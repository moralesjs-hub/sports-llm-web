export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Unix timestamp in milliseconds when the current limit window resets. */
  resetAt: number;
  retryAfterSeconds: number;
  backend: "upstash" | "memory";
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

const MAX_TRACKED_KEYS = 5000;
const PRUNE_INTERVAL_MS = 60_000;
const UPSTASH_TIMEOUT_MS = 1500;
const ALLOWED_ROLES = new Set(["user", "assistant"]);

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

export const LIMITS = Object.freeze({
  maxRequests: parsePositiveIntEnv("RATE_LIMIT_MAX_REQUESTS", 15),
  windowSeconds: parsePositiveIntEnv("RATE_LIMIT_WINDOW_SECONDS", 60),
  dailyMaxRequests: parsePositiveIntEnv("RATE_LIMIT_DAILY_MAX", 100),
  dailyWindowSeconds: 86_400,
  maxMessagesPerRequest: parsePositiveIntEnv("MAX_MESSAGES_PER_REQUEST", 40),
  maxUserMessageChars: parsePositiveIntEnv("MAX_USER_MESSAGE_CHARS", 2000),
  maxImageAttachments: parsePositiveIntEnv("MAX_IMAGE_ATTACHMENTS", 2),
  maxRequestBytes: parsePositiveIntEnv("MAX_REQUEST_BYTES", 4 * 1024 * 1024),
  maxTrackedKeys: MAX_TRACKED_KEYS,
});

function getEffectiveLimits() {
  return {
    maxRequests: parsePositiveIntEnv(
      "RATE_LIMIT_MAX_REQUESTS",
      LIMITS.maxRequests
    ),
    windowSeconds: parsePositiveIntEnv(
      "RATE_LIMIT_WINDOW_SECONDS",
      LIMITS.windowSeconds
    ),
    dailyMaxRequests: parsePositiveIntEnv(
      "RATE_LIMIT_DAILY_MAX",
      LIMITS.dailyMaxRequests
    ),
    dailyWindowSeconds: LIMITS.dailyWindowSeconds,
    maxMessagesPerRequest: parsePositiveIntEnv(
      "MAX_MESSAGES_PER_REQUEST",
      LIMITS.maxMessagesPerRequest
    ),
    maxUserMessageChars: parsePositiveIntEnv(
      "MAX_USER_MESSAGE_CHARS",
      LIMITS.maxUserMessageChars
    ),
    maxImageAttachments: parsePositiveIntEnv(
      "MAX_IMAGE_ATTACHMENTS",
      LIMITS.maxImageAttachments
    ),
    maxRequestBytes: parsePositiveIntEnv(
      "MAX_REQUEST_BYTES",
      LIMITS.maxRequestBytes
    ),
  };
}

// Persist the in-memory sliding window store across dev hot reloads.
const globalForRateLimit = globalThis as typeof globalThis & {
  __blitzRateLimitStore?: Map<string, number[]>;
  __blitzRateLimitLastPrune?: number;
};

const memoryStore: Map<string, number[]> =
  globalForRateLimit.__blitzRateLimitStore ?? new Map<string, number[]>();
globalForRateLimit.__blitzRateLimitStore = memoryStore;

let lastPruneAt = globalForRateLimit.__blitzRateLimitLastPrune ?? 0;

function pruneMemoryStore(now: number, windowMs: number, force = false): void {
  if (!force && now - lastPruneAt < PRUNE_INTERVAL_MS) return;

  const cutoff = now - windowMs;
  for (const [k, timestamps] of memoryStore) {
    const fresh = timestamps.filter((ts) => ts > cutoff);
    if (fresh.length === 0) {
      memoryStore.delete(k);
    } else if (fresh.length !== timestamps.length) {
      memoryStore.set(k, fresh);
    }
  }

  lastPruneAt = now;
  globalForRateLimit.__blitzRateLimitLastPrune = now;
}

function evictOldestIfFull(key: string, now: number, windowMs: number): void {
  if (memoryStore.has(key) || memoryStore.size < MAX_TRACKED_KEYS) return;

  pruneMemoryStore(now, windowMs, true);
  while (memoryStore.size >= MAX_TRACKED_KEYS) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey === undefined) break;
    memoryStore.delete(oldestKey);
  }
}

function checkMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number,
  now: number
): RateLimitResult {
  const windowMs = windowSeconds * 1000;
  const cutoff = now - windowMs;

  pruneMemoryStore(now, windowMs);

  const existing = memoryStore.get(key) ?? [];
  const recent = existing.filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldestInWindow = recent[0] ?? now;
    const resetAt = oldestInWindow + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));

    // Refresh insertion order for active keys.
    memoryStore.delete(key);
    memoryStore.set(key, recent);

    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
      backend: "memory",
    };
  }

  evictOldestIfFull(key, now, windowMs);
  recent.push(now);
  memoryStore.delete(key);
  memoryStore.set(key, recent);

  const oldestInWindow = recent[0] ?? now;
  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - recent.length),
    resetAt: oldestInWindow + windowMs,
    retryAfterSeconds: 0,
    backend: "memory",
  };
}

async function checkUpstashRateLimit(
  key: string,
  url: string,
  token: string,
  maxRequests: number,
  windowSeconds: number,
  now: number
): Promise<RateLimitResult | null> {
  const windowMs = windowSeconds * 1000;
  const windowIndex = Math.floor(now / windowMs);
  const resetAt = (windowIndex + 1) * windowMs;
  const redisKey = `blitz:rl:${key}:${windowIndex}`;
  const endpoint = `${url.replace(/\/+$/, "")}/pipeline`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTASH_TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSeconds],
      ]),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      console.warn(`[rate-limit] Upstash returned HTTP ${res.status}; falling back to memory`);
      return null;
    }

    const payload: unknown = await res.json();
    if (!Array.isArray(payload) || payload.length === 0) return null;

    const incrEntry = payload[0] as { result?: unknown; error?: unknown };
    if (
      !incrEntry ||
      incrEntry.error !== undefined ||
      typeof incrEntry.result !== "number" ||
      !Number.isFinite(incrEntry.result)
    ) {
      return null;
    }

    const count = incrEntry.result;
    const allowed = count <= maxRequests;

    return {
      allowed,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - count),
      resetAt,
      retryAfterSeconds: allowed
        ? 0
        : Math.max(1, Math.ceil((resetAt - now) / 1000)),
      backend: "upstash",
    };
  } catch (err) {
    console.warn("[rate-limit] Upstash request failed; falling back to memory:", err instanceof Error ? err.message : "unknown");
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function sanitizeIp(raw: string | null): string | null {
  if (!raw) return null;
  const candidate = raw.trim();
  if (!candidate || candidate.length > 64) return null;
  if (!/^[a-fA-F0-9.:[\]]+$/.test(candidate)) return null;
  return candidate;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    for (const part of forwarded.split(",")) {
      const ip = sanitizeIp(part);
      if (ip) return ip;
    }
  }

  const realIp = sanitizeIp(req.headers.get("x-real-ip"));
  if (realIp) return realIp;

  return "unknown";
}

export async function checkRateLimit(key: string): Promise<RateLimitResult> {
  const normalizedKey = (key || "unknown").trim().slice(0, 128) || "unknown";
  const { maxRequests, windowSeconds, dailyMaxRequests, dailyWindowSeconds } =
    getEffectiveLimits();
  const now = Date.now();

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    const burst = await checkUpstashRateLimit(
      `b:${normalizedKey}`,
      upstashUrl,
      upstashToken,
      maxRequests,
      windowSeconds,
      now
    );
    if (burst && !burst.allowed) return burst;
    if (burst) {
      const daily = await checkUpstashRateLimit(
        `d:${normalizedKey}`,
        upstashUrl,
        upstashToken,
        dailyMaxRequests,
        dailyWindowSeconds,
        now
      );
      if (daily && !daily.allowed) return daily;
      return burst;
    }
  }

  const burst = checkMemoryRateLimit(
    `b:${normalizedKey}`,
    maxRequests,
    windowSeconds,
    now
  );
  if (!burst.allowed) return burst;

  const daily = checkMemoryRateLimit(
    `d:${normalizedKey}`,
    dailyMaxRequests,
    dailyWindowSeconds,
    now
  );
  if (!daily.allowed) return daily;

  return burst;
}

export function rateLimitHeaders(
  result: RateLimitResult
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };

  if (!result.allowed) {
    headers["Retry-After"] = String(Math.max(1, result.retryAfterSeconds));
  }

  return headers;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function countPartsTextLength(parts: unknown[]): number {
  let total = 0;
  for (const part of parts) {
    if (
      isPlainObject(part) &&
      part.type === "text" &&
      typeof part.text === "string"
    ) {
      total += part.text.length;
    }
  }
  return total;
}

function getPartsTrimmedText(parts: unknown[]): string {
  const chunks: string[] = [];
  for (const part of parts) {
    if (
      isPlainObject(part) &&
      part.type === "text" &&
      typeof part.text === "string"
    ) {
      chunks.push(part.text);
    }
  }
  return chunks.join("").trim();
}

function countImageParts(parts: unknown[]): number {
  let count = 0;
  for (const part of parts) {
    if (!isPlainObject(part)) continue;
    if (part.type === "image") {
      count += 1;
    } else if (
      part.type === "file" &&
      typeof part.mimeType === "string" &&
      part.mimeType.toLowerCase().startsWith("image/")
    ) {
      count += 1;
    }
  }
  return count;
}

function countMessageImages(message: Record<string, unknown>): number {
  let count = 0;

  if (Array.isArray(message.experimental_attachments)) {
    count += message.experimental_attachments.length;
  }

  if (Array.isArray(message.content)) {
    count += countImageParts(message.content);
  } else if (Array.isArray(message.parts)) {
    count += countImageParts(message.parts);
  }

  return count;
}

function hasUnsafeFilePart(parts: unknown[]): boolean {
  for (const part of parts) {
    if (!isPlainObject(part)) continue;
    // The UI sends screenshots strictly via experimental_attachments; reject
    // inline file/image parts so SVG/GIF/remote URLs and cap bypasses are blocked.
    if (part.type === "file" || part.type === "image") {
      return true;
    }
  }
  return false;
}

function getMessageTextInfo(message: Record<string, unknown>): {
  length: number;
  hasNonWhitespace: boolean;
} {
  // AI SDK v4 convertToCoreMessages prioritizes `parts` over `content` when present
  if (Array.isArray(message.parts)) {
    return {
      length: countPartsTextLength(message.parts),
      hasNonWhitespace: getPartsTrimmedText(message.parts).length > 0,
    };
  }

  if (Array.isArray(message.content)) {
    return {
      length: countPartsTextLength(message.content),
      hasNonWhitespace: getPartsTrimmedText(message.content).length > 0,
    };
  }

  if (typeof message.content === "string") {
    return {
      length: message.content.length,
      hasNonWhitespace: message.content.trim().length > 0,
    };
  }

  return { length: 0, hasNonWhitespace: false };
}

export function validateChatRequest(body: unknown): ValidationResult {
  const limits = getEffectiveLimits();

  if (!isPlainObject(body)) {
    return { ok: false, status: 400, error: "Invalid request body." };
  }

  if (!Array.isArray(body.messages)) {
    return { ok: false, status: 400, error: "Messages must be an array." };
  }

  if (body.messages.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "At least one message is required.",
    };
  }

  if (body.messages.length > limits.maxMessagesPerRequest) {
    return {
      ok: false,
      status: 400,
      error: `Too many messages in conversation (max ${limits.maxMessagesPerRequest}). Please start a new chat.`,
    };
  }

  let latestUserMessage: Record<string, unknown> | null = null;
  const maxAssistantChars = Math.max(limits.maxUserMessageChars * 8, 16_000);

  for (const entry of body.messages) {
    if (!isPlainObject(entry)) {
      return { ok: false, status: 400, error: "Invalid message format." };
    }

    if (typeof entry.role !== "string" || !ALLOWED_ROLES.has(entry.role)) {
      return { ok: false, status: 400, error: "Unsupported message role." };
    }

    if (
      (Array.isArray(entry.parts) && hasUnsafeFilePart(entry.parts)) ||
      (Array.isArray(entry.content) && hasUnsafeFilePart(entry.content))
    ) {
      return {
        ok: false,
        status: 400,
        error: "Unsupported file or remote image part in message.",
      };
    }

    const entryText = getMessageTextInfo(entry);
    const charCap =
      entry.role === "user" ? limits.maxUserMessageChars : maxAssistantChars;
    if (entryText.length > charCap) {
      return {
        ok: false,
        status: 400,
        error: `Message is too long (max ${limits.maxUserMessageChars} characters for user messages).`,
      };
    }

    const imageCount = countMessageImages(entry);
    if (imageCount > limits.maxImageAttachments) {
      return {
        ok: false,
        status: 400,
        error: `Too many image attachments (max ${limits.maxImageAttachments} per message).`,
      };
    }

    if (entry.role === "user") {
      latestUserMessage = entry;
    }
  }

  if (!latestUserMessage) {
    return { ok: false, status: 400, error: "A user message is required." };
  }

  const textInfo = getMessageTextInfo(latestUserMessage);
  const latestImageCount = countMessageImages(latestUserMessage);

  if (!textInfo.hasNonWhitespace && latestImageCount === 0) {
    return { ok: false, status: 400, error: "Message cannot be empty." };
  }

  return { ok: true };
}
