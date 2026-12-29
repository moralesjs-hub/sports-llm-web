/** Apex shows this site in a frame, and answers lookups in its own NFL figures. Set NEXT_PUBLIC_APEX_URL to use another copy of it. */
export const APEX_URL = (
  process.env.NEXT_PUBLIC_APEX_URL?.trim() || "https://apex-ngs-ecru.vercel.app"
).replace(/\/+$/, "");

const UNAVAILABLE = { error: "Apex's figures can't be reached right now." };
const TIMEOUT_MS = 10_000;

export type ApexLookup =
  | "query_ngs_metrics"
  | "get_fantasy_outlook"
  | "get_team_figures"
  | "recent_games"
  | "role_trend"
  | "opponent_allowed"
  | "with_without_teammate";

const SCORING: Record<string, string> = {
  PPR: "ppr",
  "Half-PPR": "half",
  Standard: "standard",
};

/** Never throws: the model reads `error` and says so. */
export async function askApex(
  name: ApexLookup,
  args: Record<string, unknown>,
  fantasyFormat: string | null = null
): Promise<unknown> {
  try {
    const res = await fetch(`${APEX_URL}/api/blitz/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        arguments: args,
        scoring: (fantasyFormat && SCORING[fantasyFormat]) || "ppr",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return UNAVAILABLE;
    const body = (await res.json()) as { result?: unknown; error?: string };
    return body.result ?? { error: body.error ?? UNAVAILABLE.error };
  } catch {
    return UNAVAILABLE;
  }
}

export interface FrameMessage {
  origin: string;
  source: unknown;
  data: unknown;
}

/** The question in a message from the Apex page around this one, or null for anything else. */
export function questionFromApex(event: FrameMessage, parent: unknown, selfOrigin?: string): string | null {
  if (event.source !== parent) return null;
  const allowed = [new URL(APEX_URL).origin];
  if (selfOrigin) allowed.push(selfOrigin);
  if (!allowed.includes(event.origin)) return null;
  const data = event.data as { type?: unknown; text?: unknown } | null;
  if (data?.type !== "blitz:ask" || typeof data.text !== "string") return null;
  return data.text.trim().slice(0, 2000) || null;
}
