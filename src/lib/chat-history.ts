import type { Attachment, Message, ToolInvocation } from "ai";

export const STORAGE_KEY = "blitz_chats_v1";
export const MAX_CONVERSATIONS = 25;

const MAX_TITLE_LENGTH = 42;
// Match /api/chat allowed roles so restored threads never fail follow-up turns
const VALID_ROLES = new Set<Message["role"]>(["user", "assistant"]);

export interface SavedConversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function sanitizeToolInvocations(raw: unknown): ToolInvocation[] | undefined {
  if (!Array.isArray(raw)) return undefined;

  const valid: ToolInvocation[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const { toolCallId, toolName, state, args, step } = item;
    // Only keep completed tool invocations — AI SDK v4 convertToCoreMessages
    // throws MessageConversionError if a restored invocation lacks a result.
    if (
      state !== "result" ||
      !("result" in item) ||
      typeof toolCallId !== "string" ||
      typeof toolName !== "string"
    ) {
      continue;
    }

    const baseStep = typeof step === "number" ? { step } : {};
    valid.push({
      state: "result",
      toolCallId,
      toolName,
      args,
      result: item.result,
      ...baseStep,
    });
  }

  return valid.length > 0 ? valid : undefined;
}

function parseCreatedAt(raw: unknown): Date | undefined {
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? undefined : raw;
  }
  if (typeof raw === "string" || typeof raw === "number") {
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }
  return undefined;
}

function sanitizeMessage(message: Message): Message {
  const createdAt = parseCreatedAt(message.createdAt);
  const toolInvocations = sanitizeToolInvocations(message.toolInvocations);

  // Strip base64 data URLs and untrusted URLs before persisting to localStorage,
  // keeping lightweight metadata so restored chats show a neutral placeholder chip.
  const strippedAttachments: Attachment[] = [];
  if (Array.isArray(message.experimental_attachments)) {
    for (const att of message.experimental_attachments) {
      if (!isRecord(att)) continue;
      const name = typeof att.name === "string" ? att.name.slice(0, 120) : undefined;
      const contentType =
        typeof att.contentType === "string" ? att.contentType.slice(0, 64) : undefined;
      if (name || contentType) {
        strippedAttachments.push({
          url: "",
          ...(name ? { name } : {}),
          ...(contentType ? { contentType } : {}),
        });
      }
    }
  }

  const sanitized: Message = {
    id: message.id,
    role: message.role,
    content: message.content,
  };

  if (createdAt) {
    sanitized.createdAt = createdAt;
  }
  if (toolInvocations) {
    sanitized.toolInvocations = toolInvocations;
  }
  if (strippedAttachments.length > 0) {
    sanitized.experimental_attachments = strippedAttachments;
  }

  return sanitized;
}

function parseSavedMessage(raw: unknown): Message | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== "string" || !raw.id) return null;
  if (typeof raw.role !== "string" || !VALID_ROLES.has(raw.role as Message["role"])) {
    return null;
  }
  if (typeof raw.content !== "string") return null;

  const message: Message = {
    id: raw.id,
    role: raw.role as Message["role"],
    content: raw.content,
    createdAt: parseCreatedAt(raw.createdAt),
    toolInvocations: sanitizeToolInvocations(raw.toolInvocations),
    experimental_attachments: Array.isArray(raw.experimental_attachments)
      ? (raw.experimental_attachments as Attachment[])
      : undefined,
  };

  return sanitizeMessage(message);
}

function sortAndCap(list: SavedConversation[]): SavedConversation[] {
  return [...list]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_CONVERSATIONS);
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: unknown; code?: unknown };
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function deriveTitle(messages: Message[]): string {
  const firstUser = messages.find(
    (m) => m.role === "user" && m.content.trim().length > 0
  );
  if (!firstUser) {
    const hasImageUser = messages.some(
      (m) =>
        m.role === "user" &&
        Array.isArray(m.experimental_attachments) &&
        m.experimental_attachments.length > 0
    );
    return hasImageUser ? "Screenshot chat" : "New chat";
  }

  const collapsed = firstUser.content.replace(/\s+/g, " ").trim();
  if (!collapsed) return "New chat";
  if (collapsed.length <= MAX_TITLE_LENGTH) return collapsed;

  const slice = collapsed.slice(0, MAX_TITLE_LENGTH - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const boundary = lastSpace >= 20 ? slice.slice(0, lastSpace) : slice;
  return `${boundary.replace(/[\s,.;:!?-]+$/, "")}…`;
}

export function loadConversations(): SavedConversation[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const byId = new Map<string, SavedConversation>();

    for (const item of parsed) {
      if (!isRecord(item)) continue;
      if (typeof item.id !== "string" || !item.id) continue;
      if (!Array.isArray(item.messages)) continue;

      const updatedAt =
        typeof item.updatedAt === "number" && Number.isFinite(item.updatedAt)
          ? item.updatedAt
          : null;
      if (updatedAt === null) continue;

      const createdAt =
        typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
          ? item.createdAt
          : updatedAt;

      const messages: Message[] = [];
      for (const rawMsg of item.messages) {
        const msg = parseSavedMessage(rawMsg);
        if (msg) messages.push(msg);
      }
      if (messages.length === 0) continue;

      const title =
        typeof item.title === "string" && item.title.trim().length > 0
          ? item.title.trim()
          : deriveTitle(messages);

      const existing = byId.get(item.id);
      if (!existing || updatedAt > existing.updatedAt) {
        byId.set(item.id, {
          id: item.id,
          title,
          createdAt,
          updatedAt,
          messages,
        });
      }
    }

    return sortAndCap(Array.from(byId.values()));
  } catch {
    return [];
  }
}

export function saveConversations(list: SavedConversation[]): void {
  if (typeof window === "undefined") return;

  let trimmed = sortAndCap(list).map((conv) => ({
    ...conv,
    messages: conv.messages.map(sanitizeMessage),
  }));

  while (trimmed.length > 0) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      return;
    } catch (err) {
      if (!isQuotaExceededError(err)) {
        return;
      }
      trimmed = trimmed.slice(0, trimmed.length - 1);
    }
  }

  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function upsertConversation(
  list: SavedConversation[],
  conv: { id: string; messages: Message[]; existingCreatedAt?: number }
): SavedConversation[] {
  if (!conv.id || conv.messages.length === 0) {
    return list;
  }

  const sanitizedMessages = conv.messages.map(sanitizeMessage);
  const existing = list.find((item) => item.id === conv.id);
  const now = Date.now();

  const updated: SavedConversation = {
    id: conv.id,
    // Derive title BEFORE sanitization so image-only chats get "Screenshot chat".
    title: deriveTitle(conv.messages),
    createdAt: conv.existingCreatedAt ?? existing?.createdAt ?? now,
    updatedAt: now,
    messages: sanitizedMessages,
  };

  return sortAndCap([updated, ...list.filter((item) => item.id !== conv.id)]);
}

export function deleteConversation(
  list: SavedConversation[],
  id: string
): SavedConversation[] {
  return list.filter((item) => item.id !== id);
}

export function clearAllConversations(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatRelativeTime(timestamp: number): string {
  if (!Number.isFinite(timestamp)) return "";

  const now = Date.now();
  const diffMs = now - timestamp;

  if (diffMs < 60_000) return "Just now";

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 24) return `${hours}h ago`;

  const date = new Date(timestamp);
  const current = new Date(now);
  const startOfToday = new Date(
    current.getFullYear(),
    current.getMonth(),
    current.getDate()
  ).getTime();
  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime();

  const dayDiff = Math.round((startOfToday - startOfDate) / 86_400_000);
  if (dayDiff === 1) return "Yesterday";

  const options: Intl.DateTimeFormatOptions =
    date.getFullYear() === current.getFullYear()
      ? { month: "short", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" };

  return new Intl.DateTimeFormat("en-US", options).format(date);
}
