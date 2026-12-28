# Blitz v2 Cohesion Spec

Status: Active contract for parallel implementation of **Saved Chat History**, **Rate Limiting & Usage Caps**, **Screenshot / Image Upload**, and **Evaluation Test Suite**.

Scope: Do not break existing behavior (`blitz_preferences_v1` storage, 11 ESPN tools, `useChat` streaming, `My teams` + fantasy format context).

---

## 1. Product Voice & UX Invariants

1. **Persona ("chill buddy"):** Casual, conversational, direct—like texting a sharp friend watching the games. Zero corporate filler ("Certainly!", "As an AI", "I'd be happy to help").
2. **Adaptive depth:** Short, direct answers for simple asks (scores, quick rules, single-team status). Deeper breakdowns only when asked *why*, comparing players/teams, analyzing a screenshot, or exploring strategy.
3. **Clarifying questions on broad asks:** Never dump walls of text for vague prompts ("Who's injured in the NFL?", "What's the news?", "Who should I start?", "Tell me about the NBA", or a screenshot sent with no prompt). Give at most a 1-sentence summary or 2–3 notable bullets, then ask 1–2 short narrowing questions. For specific asks ("Chiefs injuries", "today's NFL scores"), answer directly first, then optionally offer one natural follow-up.
4. **Zero emojis everywhere:** No emojis in `SYSTEM_PROMPT`, assistant outputs, UI chrome, button labels, empty states, error copy, or eval expectations. Use `lucide-react` icons in UI instead.
5. **Honest grounding:** Never invent live scores, stats, injuries, or unreadable screenshot numbers. If ESPN omits data or an image crop cuts off a column, say so plainly.
6. **Table & Markdown hygiene:**
   - Multiple scores: `| Matchup | Score | Status | TV |` with short names (`49ers @ Chiefs`) and `9–20` (en-dash, no spaces).
   - Standings, rankings, schedules, comparisons: clean single-line cell values.
   - Never output `<br>` inside Markdown tables; place news headlines as bullets underneath.
   - Brief intro/outro (1 short sentence). Avoid cluttered numbered lists with nested bullets.
7. **Friendly, plain-language errors:** Client must never display raw JSON (`{"error":"..."}`). Always unwrap server error JSON into friendly Blitz-voice copy.
8. **Respect user context silently:** Keep reading `favoriteTeams` and `fantasyFormat` (`PPR` / `Half-PPR` / `Standard`). Reference them naturally on broad or fantasy-relevant asks without awkwardly announcing "Based on your preferences."

---

## 2. Visual Design Invariants (All 20 Rules)

Every new drawer, modal-free panel, button, preview strip, chip, empty state, and error row must satisfy all 20 rules:

1. **Flat `#0a0a0b` canvas:** Root `html`, `body`, page wrapper, sticky header, and fixed bottom input dock all use solid `#0a0a0b`.
2. **Dark neutral surfaces (`#121215` / `#18181b`):** Elevated surfaces use `#0e0e10` (header drawer), `#121215` (dropdowns/panels), or `#18181b` (`bg-zinc-900` / `bg-zinc-900/70` for composer, message bubbles, tool badges, error row).
3. **Neutral 1px zinc borders:** Containers, drawers, cards, tables, previews, and inputs use `border-zinc-800` (default) or `border-zinc-700` (interactive/focused-adjacent); hover/focus shifts to `border-zinc-600` or `border-zinc-500`.
4. **Single `#22c55e` accent:** Reserve `#22c55e` strictly for the Blitz mark, live indicator dot, active tab underline, send button fill, active preference chip fill, completed tool check icon, copy confirmation check, and small `Has prefs` dot. No secondary brand colors.
5. **No gradients:** Zero `bg-gradient-*`, `linear-gradient`, or `radial-gradient` anywhere in CSS or JSX.
6. **No purple (or indigo/violet/fuchsia):** Zero purple utility classes or hex values in UI, icons, badges, or focus rings.
7. **No glassmorphism / backdrop blur:** Zero `backdrop-blur-*` or translucent frosted overlays. Header, drawers, dropdowns, and dock are solid opaque surfaces.
8. **No glowing or colored shadows:** Zero `shadow-[0_0_...]`, `drop-shadow-*`, or neon glows. Separate layers with surface contrast and 1px zinc borders instead.
9. **No colored card borders:** Never apply `border-[#22c55e]`, `border-red-*`, `border-amber-*`, or `border-blue-*` to cards, message bubbles, chat-history rows, image previews, or error containers. (Existing exception: tiny active toggle pill for `PPR`/`Half-PPR`/`Standard` inside `My teams`.) Error states use `border-zinc-800 bg-zinc-900` with `text-red-400` icon / `text-red-300` message text.
10. **No all-caps labels:** Use sentence case or standard league abbreviations (`NFL`, `NBA`, `PPR`, `TV`) only. Never use `uppercase` class or `tracking-widest` eyebrow labels.
11. **Locked font pairing:** Headings/brand use `font-display` (`Space Grotesk`, weights 500–700). Body/UI/tables/inputs use `Plus Jakarta Sans` (weights 400–700). No additional webfonts.
12. **Uniform `lucide-react` stroke weight:** Every new and updated icon uses `strokeWidth={1.75}` (match existing icons; avoid mixing `1.5`/`2`/`2.5`). Note: existing `ArrowUp` send icon in `src/app/page.tsx` is `2.25`—optional to normalize to `1.75`, never exceed for new icons.
13. **Matched outer/inner border radii:** Maintain concentric geometry: outer radius = inner radius + padding. Specifically, input dock is `rounded-[20px]` with `p-2` (8px), so inner send button, attach button, and compact thumbnail tiles use `rounded-[12px]`. Header buttons/inputs/chips use `rounded-lg` (8px) or `rounded-md` (6px). Message bubbles/tables use `rounded-2xl` / `rounded-xl`.
14. **Clean text wrapping:** Use `text-balance` on display headings, `text-pretty` on lead copy, `whitespace-nowrap` on header buttons, pills, table headers, and first table column, `truncate` on saved chat titles, and `tabular-nums` on scores, counts, and timestamps.
15. **Zero emojis in UI:** No unicode emojis inside labels, buttons, empty states, or placeholders.
16. **Editorial hairline rhythm (no identical card grids):** Saved chat history rows and prompt rows use `divide-y divide-zinc-800/80` single-column flat rows, not boxed card grids.
17. **Compact chrome, no viewport bloat:** Sticky header stays single-row (`py-3.5`). Only **one** header drawer (`History` OR `My teams`) may be open at a time so the top chrome never stacks vertically over the chat.
18. **Restrained error & status colors:** Use muted `text-red-400`/`text-red-300` only for real errors (rate limit, validation, API failure) and `text-zinc-400` for secondary metadata/hints—no loud alert banners.
19. **Flat solid scrollbars & focus states:** Keep custom dark scrollbar (`#0a0a0b` track, `#27272a` thumb). Use border color shifts (`focus:border-zinc-500` / `focus-within:border-zinc-500`) instead of bright colored browser rings; preserve keyboard focus visibility.
20. **Touch & mobile safety:** Interactive icon buttons are at least `h-9 w-9` (36px) in the input dock or `py-1.5 px-2.5` in the header, zero horizontal overflow down to 320px width, and `pb-36` (expanding dynamically when image previews are staged) so the fixed dock never covers the last assistant message.

---

## 3. Exact Integration Contract: `src/app/page.tsx`

### 3.1 Header Layout (Max 3 Compact Buttons)
Inside `<header>` -> `mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5 sm:px-6`:

- **Left (brand):** Zap mark (`h-8 w-8 rounded-lg bg-[#22c55e]`) + `Blitz` (`font-display text-base font-semibold`) + `Live sports` dot/label (`hidden sm:inline-flex` so mobile 320–375px never crowds).
- **Right (max 3 compact buttons, `flex items-center gap-2 shrink-0`):**
  1. **History** (`History` icon from `lucide-react`, `strokeWidth={1.75}`): toggles `historyOpen` (closes `prefsOpen`). Label `History` visible at `sm:` (`hidden sm:inline`), always set `aria-label="Chat history"`. Optional subtle count or `bg-[#22c55e]` 6px dot only if helpful; keep it quiet.
  2. **My teams** (`SlidersHorizontal`, `strokeWidth={1.75}`): toggles `prefsOpen` (closes `historyOpen`). Label `My teams` visible at `sm:` (`hidden sm:inline`), `aria-label="My teams and preferences"`. Keep existing `#22c55e` dot when `hasPrefs` is true.
  3. **New chat** (`RotateCcw`, `strokeWidth={1.75}`): shown only when `messages.length > 0` (keeps empty hero uncluttered and button count ≤ 3). Label `New chat` visible at `sm:` (`hidden sm:inline`), `aria-label="New chat"`.
- **Mutual exclusion:** Opening `History` sets `prefsOpen = false`; opening `My teams` sets `historyOpen = false`. Both drawers render directly inside `<header>` as `border-t border-zinc-800 bg-[#0e0e10]` (zero modals, zero backdrop blur).

### 3.2 History Drawer & State Rules
- **Storage keys:**
  - Keep existing `blitz_preferences_v1` untouched.
  - New chats key: `blitz_chats_v1` (JSON array of saved conversations, max `25`, sorted by `updatedAt` descending).
  - Suggested helper module: `src/lib/chat-history.ts`.
- **Conversation record shape:**
  ```ts
  interface SavedChat {
    id: string;
    title: string;        // First user message trimmed to 42 chars, or "Screenshot chat"
    createdAt: number;
    updatedAt: number;
    messages: Message[];  // AI SDK v4 Message[], with data: attachment URLs stripped
  }
  ```
- **Attachment persistence rule (critical):** Never store base64 `data:` image URLs in `localStorage` (5 MB quota overflows after 2–5 screenshots). On save, strip `data:` URLs from `experimental_attachments` and preserve lightweight metadata (`{ name, contentType, url: "" }` or flag) so restored user messages render a compact neutral chip (e.g., `Image icon` + `"Screenshot (not saved locally)"` or filename). Wrap `localStorage.setItem` in `try/catch`; on `QuotaExceededError`, drop oldest chats and retry once, never crash UI.
- **Stream safety on switch/delete/new:** Always call `stop()` from `useChat` **before** calling `setMessages(...)` or changing `activeChatId` so an in-flight stream from chat A cannot leak chunks into chat B. Reset local attachment queue and clear inline upload errors on switch/new.
- **History drawer UI:**
  - `max-h-72 overflow-y-auto` inside `max-w-3xl mx-auto px-4 sm:px-6 py-2`.
  - Flat `divide-y divide-zinc-800/80` rows: title (`truncate text-sm text-zinc-100`), concise relative date/time (`text-xs text-zinc-400 tabular-nums`), active indicator (`bg-[#22c55e]` 6px dot on left, neutral `bg-zinc-900` row highlight—no colored border), and a `Trash2` (`h-3.5 w-3.5`, `strokeWidth={1.75}`, `aria-label="Delete chat"`) button calling `e.stopPropagation()`.
  - Empty state: single concise muted line (`"No saved chats yet. Ask Blitz something to start one."`).
  - Optional footer link? Not needed; avoid adding a 4th header button or bulky toolbar.

### 3.3 Input Dock with Screenshot Upload
Keep fixed solid dock (`fixed inset-x-0 bottom-0 z-20 border-t border-zinc-800 bg-[#0a0a0b] py-4`) -> `mx-auto max-w-3xl px-4 sm:px-6`:

- **Matched dock geometry:** `rounded-[20px] border border-zinc-700 bg-zinc-900 p-2` (becomes `focus-within:border-zinc-500`; on active file drag-over shifts to `border-dashed border-zinc-500 bg-[#121215]`).
- **Inner row (`flex items-center gap-2`):**
  1. **Attach-image button** (`ImagePlus` icon, `strokeWidth={1.75}`): `flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30`, `aria-label="Attach screenshot"`. Triggers hidden `<input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" />`.
  2. **Text input:** `flex-1 min-w-0 bg-transparent py-1.5 text-sm text-zinc-100 placeholder-zinc-400 focus:outline-none`. Supports `onPaste` for clipboard images (`clipboardData.items`).
  3. **Send button:** `flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#22c55e] text-[#0a0a0b] hover:opacity-90 disabled:opacity-30`, `aria-label="Send message"`. Enabled when `!isLoading && (input.trim().length > 0 || pendingAttachments.length > 0)`.
- **Pending attachment preview strip (only rendered when `pendingAttachments.length > 0`):**
  - Renders inside the top of the `rounded-[20px]` container (`mb-2 flex flex-wrap gap-2 px-1 pt-1`) so the dock stays one cohesive matched capsule.
  - Each thumbnail: `relative h-14 w-14 overflow-hidden rounded-[12px] border border-zinc-700 bg-[#121215]` with `object-cover`, plus compact top-right remove button (`X`, `h-3 w-3`, `strokeWidth={1.75}`, `aria-label="Remove image"`).
- **Client-side validation & compression (suggested helper `src/lib/images.ts`):**
  - Allow only `image/png`, `image/jpeg`, `image/webp`.
  - Max `2` images per message.
  - Resize/compress images client-side via `<canvas>` when oversized (target max `1600px` long edge, output JPEG/WEBP ≤ `~900 KB` binary) so combined requests stay comfortably below Vercel's 4.5 MB body cap even with multi-turn follow-ups. Keep sharp box-score text readable (avoid aggressive JPEG quality < `0.78`).
  - Inline error line directly above the dock (`mb-2 text-xs text-red-300`, no heavy box) for rejected format, count, or size. Clear automatically on valid attach or dismiss.
- **Drag-and-drop:** Handle `onDragOver` / `onDragLeave` / `onDrop` on the dock form (or page wrapper) without adding a full-screen blurred overlay.
- **Submitting attachments with AI SDK v4:**
  - Use `handleSubmit(e, { experimental_attachments: pendingAttachments, allowEmptySubmit: true })` (if `input` is empty and image is attached, verify `ai@4.3.16` `allowEmptySubmit` or send a fallback empty/neutral text prompt like `"Break this down for me."` so the model always responds cleanly). Clear `pendingAttachments` immediately on submit.
  - Render sent user images cleanly above/inside the user message bubble (`rounded-xl border border-zinc-800 max-h-60 object-contain bg-[#121215]`).
- **Dynamic bottom padding:** Keep `pb-36` default on `<main>`, increasing slightly when `pendingAttachments.length > 0` (e.g., `pb-52`) so thumbnails never overlap messages.

### 3.4 Error Banner Unwrapping
Because AI SDK v4 `useChat` sets `error.message` to `await response.text()`, parse `error.message` safely in `page.tsx`:
- Try `JSON.parse(error.message)` -> if it has string `.error`, display that string (e.g., `"Slow down — you hit the message limit. Try again in 42 seconds."`).
- If not valid JSON, display `error.message` (or existing fallback string).
- Keep the existing flat neutral error row (`border border-zinc-800 bg-zinc-900 text-red-300`, `ShieldAlert` `strokeWidth={1.75}`). No raw JSON, no retry-spam button.
- Note: on HTTP `429` or `400`, `useChat` calls `restoreMessagesOnFailure()` automatically—do not double-append the failed message into `blitz_chats_v1`.

---

## 4. Exact API Contract: `src/app/api/chat/route.ts`

Keep `export const maxDuration = 30;`, existing `gateway` provider config (`AI_GATEWAY_API_KEY` -> `https://ai-gateway.vercel.sh/v1`, fallback `OPENAI_API_KEY`), `AI_MODEL` (default `"openai/gpt-4o-mini"`, vision-capable), `temperature: 0.7`, and `maxSteps: 6`.

### 4.1 Strict Request Pipeline Order

1. **Rate limit check (MUST run before reading/parsing body or calling LLM):**
   - Suggested helper: `src/lib/rate-limit.ts`.
   - Extract IP from `req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "anonymous"`.
   - Backends (zero new npm dependencies—use native `fetch` for Upstash):
     - If `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set: Upstash Redis REST sliding/window counter (fail open only on transient Redis network outage with server `console.warn`, never silently skip validation).
     - Otherwise: in-memory sliding-window `Map<string, number[]>` with periodic pruning so memory stays bounded (document that in-memory is best-effort per serverless isolate on Vercel; recommend Upstash for hard public limits).
   - Default limits (env-configurable):
     - Burst window: `RATE_LIMIT_MAX_REQUESTS` = `15` requests / `RATE_LIMIT_WINDOW_SEC` = `60` seconds per IP.
     - Daily cap: `RATE_LIMIT_DAILY_MAX` = `100` requests / `86400` seconds per IP.
   - Rate-limit headers attached to **every** response (`200`, `429`):
     - `X-RateLimit-Limit`
     - `X-RateLimit-Remaining`
     - `X-RateLimit-Reset` (Unix epoch seconds)
   - On limit exceeded, immediately return HTTP **`429`**:
     - Headers: `Content-Type: application/json`, `Retry-After: <integer seconds >= 1>`, plus `X-RateLimit-*`.
     - Body:
       ```json
       {
         "error": "Whoa, slow down a bit — you hit the message limit. Try again in 42 seconds.",
         "code": "RATE_LIMITED",
         "retryAfter": 42
       }
       ```

2. **Raw body size check (before `JSON.parse`):**
   - Reject `Content-Length > 4_194_304` (4 MB) immediately.
   - Read `const raw = await req.text()` and verify `Buffer.byteLength(raw, "utf8") <= 4_194_304` (blocks chunked requests bypassing `Content-Length`).
   - On violation return HTTP **`400`**:
     ```json
     {
       "error": "That message is too large to send. Try smaller or fewer screenshots.",
       "code": "PAYLOAD_TOO_LARGE"
     }
     ```

3. **JSON parse & schema validation:**
   - Parse `raw` in `try/catch`; invalid JSON -> HTTP `400` `{ "error": "Invalid JSON request body.", "code": "INVALID_JSON" }`.
   - Validate `messages`:
     - Must be a non-empty array, max `40` messages (HTTP `400` `code: "INVALID_MESSAGES"` if empty/non-array or over limit).
     - Allowed client roles: `"user"` and `"assistant"` only (reject injected `"system"` role messages with HTTP `400` `code: "INVALID_ROLE"`). Allow `toolInvocations` / `parts` on `"assistant"` messages so multi-turn AI SDK v4 tool history stays valid.
     - Max text content length per `"user"` message: `4000` chars (HTTP `400` `code: "MESSAGE_TOO_LONG"`).
   - Validate `preferences` (non-fatal defaults, sanitized):
     - `favoriteTeams`: array of trimmed non-empty strings, max `12` entries, each max `60` chars.
     - `fantasyFormat`: `"PPR" | "Half-PPR" | "Standard"` only (ignore others).

4. **Image attachment validation (`experimental_attachments`):**
   - Allowed MIME types ONLY: `image/png`, `image/jpeg`, `image/webp`. Reject SVGs, GIFs, PDFs, or unknown types with HTTP `400` `code: "INVALID_ATTACHMENT_TYPE"`.
   - Allowed URL format: `data:image/(png|jpeg|webp);base64,<payload>` ONLY. Reject remote `http://`/`https://` URLs (prevents SSRF and broken links) and reject mismatched MIME vs `contentType` header with HTTP `400` `code: "INVALID_ATTACHMENT_URL"`.
   - Size & count caps:
     - Max `2` images per message.
     - Max `4` images total across the full `messages` array.
     - Max decoded image size: `2 MB` (`2_097_152` bytes) per image.
     - On violation return HTTP `400` with crisp `{ "error": "...", "code": "ATTACHMENT_LIMIT_EXCEEDED" }`.
   - Empty text with valid image attachment: ALLOWED (do not reject `content: ""` when a validated `experimental_attachments` entry is present).

5. **Multimodal AI SDK v4 conversion & prompt assembly:**
   - Convert incoming UI messages with `convertToCoreMessages(messages)` from `"ai"` (`ai@^4.3.16`) so `experimental_attachments` become `ImagePart`s on `CoreUserMessage`. Wrap in `try/catch` and return HTTP `400` `{ "error": "Couldn't read one of your messages or images.", "code": "MESSAGE_CONVERSION_ERROR" }` on conversion error.
   - Check API key presence: if neither `AI_GATEWAY_API_KEY` nor `OPENAI_API_KEY` is configured, return HTTP `500` `{ "error": "Blitz isn't configured with an AI API key right now.", "code": "MISSING_API_KEY" }`.
   - Preserve exact `today` (`America/New_York`) and `userContext` (`favoriteTeams`, `fantasyFormat`) injection.
   - Extend `SYSTEM_PROMPT` with one concise screenshot rule block:
     - Read visible stats, scores, players, or standings from shared images accurately; never guess obscured or cropped values.
     - Pair vision reads with live ESPN tools when current context helps (e.g., checking injury status or live game updates for players shown in a lineup screenshot).
     - Keep Blitz's voice, zero emojis, Markdown table hygiene, and ask a short clarifying question if the user attached an image without specifying what they want.

6. **Preserve all 11 ESPN tools identically:**
   Keep exact tool names, descriptions, Zod schemas, and `execute` handlers backed by `src/lib/espn.ts`:
   1. `get_live_scores`
   2. `get_game_summary`
   3. `get_sports_news`
   4. `get_standings`
   5. `get_team_info`
   6. `compare_teams`
   7. `get_team_schedule`
   8. `get_team_roster`
   9. `get_injuries`
   10. `search_players`
   11. `get_rankings`

7. **Response:**
   - Return `result.toDataStreamResponse()` with `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset` headers merged in.

### 4.2 Standard Error JSON Shape
Every non-2xx response (`429`, `400`, `500`) uses:
```json
{
  "error": "Human-friendly message in Blitz voice",
  "code": "RATE_LIMITED | PAYLOAD_TOO_LARGE | INVALID_JSON | INVALID_MESSAGES | INVALID_ROLE | MESSAGE_TOO_LONG | INVALID_ATTACHMENT_TYPE | INVALID_ATTACHMENT_URL | ATTACHMENT_LIMIT_EXCEEDED | MESSAGE_CONVERSION_ERROR | MISSING_API_KEY",
  "retryAfter": 42
}
```
(`retryAfter` included on `429` only, matching the `Retry-After` HTTP header.)

---

## 5. Parallel Feature File Boundaries

To avoid merge conflicts across parallel tracks:
- **History:** `src/lib/chat-history.ts` + header drawer/state wiring in `src/app/page.tsx`.
- **Rate Limiting:** `src/lib/rate-limit.ts` + top-of-POST integration in `src/app/api/chat/route.ts`.
- **Image Upload:** `src/lib/images.ts` + dock/preview/message rendering in `src/app/page.tsx` + attachment validation & `convertToCoreMessages` in `src/app/api/chat/route.ts`.
- **Evaluation Suite:** `evals/` (curated test cases + runnable script via Node built-ins; no runtime dependency bloat in `dependencies`) + optional `"eval"` script in `package.json`. Do not change app UI or API logic from the eval track.

---

## 6. Acceptance Criteria Checklist (Code Reviewer & App Tester)

### Build & Static Checks
- [ ] `npm run build` succeeds with zero TypeScript or Next.js errors.
- [ ] `npm run lint` passes without new warnings/errors.
- [ ] No new runtime bloat dependencies added for rate limiting or evals.
- [ ] All 11 ESPN tools exist in `src/app/api/chat/route.ts` with unchanged names and Zod schemas.

### Feature 1: Saved Chat History
- [ ] `blitz_preferences_v1` continues to save/load favorite teams and fantasy format without regression.
- [ ] Sending messages persists the thread in `blitz_chats_v1` with auto-generated title (`≤ 42` chars, or `"Screenshot chat"` for image-only).
- [ ] Switching, creating (`New chat`), and deleting chats works without leaking chunks from an in-flight stream (`stop()` called first).
- [ ] Reloading the browser preserves saved conversations and restores messages cleanly.
- [ ] Base64 `data:` image URLs are stripped before saving to `localStorage`; restored image turns show a clean neutral placeholder chip and never trigger `QuotaExceededError`.
- [ ] Only one header drawer (`History` or `My teams`) can be open at a time.

### Feature 2: Rate Limiting & Usage Caps
- [ ] Rate limit runs before body parsing or any LLM call.
- [ ] Exceeding the window returns HTTP `429` JSON (`{ error, code: "RATE_LIMITED", retryAfter }`) with `Retry-After` and `X-RateLimit-*` headers.
- [ ] In-memory sliding window works with zero env vars; optional Upstash Redis REST activates when `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` are set.
- [ ] Request body > 4 MB, invalid JSON, empty `messages`, injected `system` role, `> 40` messages, or `> 4000`-char user message returns crisp HTTP `400` JSON.
- [ ] UI unwraps JSON error bodies and displays the friendly sentence—never raw JSON.
- [ ] Failed `429`/`400` turns are not persisted as orphaned chat entries.

### Feature 3: Screenshot / Image Upload
- [ ] PNG, JPEG, and WEBP work via attach button, clipboard paste, and drag-and-drop.
- [ ] Non-image files (e.g., SVG, GIF, PDF, TXT) and > 2 images per turn show a clear inline error and are blocked client- and server-side.
- [ ] Remote `http(s)` URLs and mismatched MIME prefixes in `experimental_attachments` are rejected by `/api/chat` with HTTP `400`.
- [ ] Oversized photos are resized/compressed client-side before sending so requests stay below 4 MB.
- [ ] Sending an image with no typed text works cleanly and produces a relevant vision read + clarifying follow-up if needed.
- [ ] Blitz accurately reads visible text/numbers from a box score or stat graphic screenshot via `gpt-4o-mini` + `convertToCoreMessages`.
- [ ] Pending thumbnails appear inside the matched `rounded-[20px]` dock and can be removed individually before send.

### Feature 4: Evaluation Test Suite
- [ ] Curated cases cover: chill buddy voice, zero emojis, adaptive depth (simple vs deep), clarifying questions on broad asks, tool routing (scores, game summary chaining, compare_teams, injuries, standings, rankings, news, schedule, roster, player search, team info), `My teams` + `PPR` context, table hygiene (`| Matchup | Score | Status | TV |`, no `<br>`, `9–20` spacing), grounding honesty, and API guardrails (`400`/`429`).
- [ ] Eval script runs cleanly from CLI, prints per-case pass/fail with reasons, and exits non-zero on failures.

### Visual & UX Compliance (All 20 Rules)
- [ ] Desktop (1280px+) and mobile (375px & 320px): header stays single-row with max 3 compact buttons (`History`, `My teams`, `New chat`), zero wrapping or horizontal overflow.
- [ ] Solid `#0a0a0b` canvas, `#0e0e10`/`#121215`/`#18181b` surfaces, neutral 1px zinc borders, single `#22c55e` accent.
- [ ] Zero gradients, zero purple, zero `backdrop-blur`, zero glowing shadows, zero colored card borders, zero all-caps labels, zero emojis in UI or responses.
- [ ] `Space Grotesk` + `Plus Jakarta Sans` preserved; `lucide-react` icons at `strokeWidth={1.75}`; dock radii matched (`rounded-[20px]` outer, `p-2`, `rounded-[12px]` inner controls/thumbnails).
- [ ] Fixed input dock never obscures the latest message, including when image previews are staged.
