# Condom report: Blitz (`sports-llm-web`)

2026-12-28 · mode: full (pre-flight audit) · checked by Antigravity with the Condom skill

> This is an automated first pass, not legal advice and not a penetration test. It lists what was checked, what was found and what wasn't looked at. Items marked **lawyer** need one. Read-only audit — no source files were modified.

## What would hurt first
1. **Unauthenticated, publicly callable AI endpoint with no daily cap, no `maxTokens` limit, and in-memory-only rate limiting unless Upstash is set in Vercel** (`SEC-ACCESS-05`, `SEC-ABUSE-03`, `SEC-AI-02`) — anyone with a script can spam `POST /api/chat` across cold/parallel Vercel serverless isolates (or send ~344 KB of forged history + images across 6 tool steps with uncapped output tokens) and run up an OpenAI / Vercel AI Gateway bill. → Owner: set hard spend caps in Vercel AI Gateway & OpenAI + configure `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (and/or Vercel WAF rate limiting). Assistant: add daily cap, `maxTokens`, and tighter input/image-part validation.
2. **No privacy notice, terms, or UI disclosure for third-party AI processing or ESPN affiliation** (`LAW-PRIV-01`, `LAW-PRIV-02`, `LAW-TERMS-01`, `LAW-IP-06`) — user prompts, favorite teams, fantasy format, and uploaded screenshots go to OpenAI via Vercel AI Gateway (and queries to ESPN's unofficial public API), yet there is no `/privacy`, `/terms`, footer, `"AI can make mistakes"` note, or `"not affiliated with ESPN"` disclaimer. → Assistant drafts `/privacy`, `/terms`, and a subtle footer/disclosure once owner confirms commercial vs. hobby status & data retention settings.
3. **Missing HTTP security headers in `next.config.ts`, uncommitted `package-lock.json`, and `HistoryDrawer` / chat-input accessibility gaps** (`SEC-DEPLOY-01`, `SEC-SUPPLY-08`, `LAW-A11Y-02`) — no CSP/`X-Frame-Options`/`nosniff`/`Referrer-Policy` configured in app code; `package-lock.json` is untracked in git so fresh installs float on caret ranges; `HistoryDrawer` lacks a keyboard focus trap and the main chat input has no accessible label. → Assistant fixes headers, a11y, and commits `package-lock.json` (after owner says go).

## Do these now (owner)
- [ ] **No leaked secrets found** in repo, local `.next/static`, or git history — no emergency key rotation triggered.
- [ ] **Check & set hard spend caps + alerts** (`SEC-ABUSE-04`) in Vercel (Spend Management + AI Gateway budget) and OpenAI Billing (if `OPENAI_API_KEY` is used).
- [ ] **Verify Vercel Environment Variables** (names only): confirm whether `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured in Production. Also confirm whether Zero Data Retention / No Prompt Training is toggled on in Vercel AI Gateway.
- [ ] **Confirm Vercel WAF rate limiting** on `/api/chat` as a second edge layer beyond code-level limits.
- [ ] **Confirm Vercel Deployment Protection** on Preview deployments (`SEC-DEPLOY-06`) so preview URLs don't expose your AI quota publicly.
- [ ] **Run `npm audit --omit=dev` locally** and check live site headers (`curl -sI https://sports-llm-web.vercel.app/`).
- [ ] **Before commercial launch:** run a USPTO trademark search on "Blitz" (Classes 009/042) and plan to replace ESPN's unofficial public endpoints with a licensed sports data API (`LAW-IP-06`).

## The app
- **App:** Blitz, public live sports AI chat app (scores, standings, injuries, schedules, rosters, news, screenshot analysis)
- **Stack:** Next.js 15 (`^15.3.3`, `15.5.31` installed), React 19 (`19.3.1` installed), AI SDK `4.3.19`, `@ai-sdk/openai ^1.3.22`, `zod 3.25.76`, `react-markdown ^10.1.0`, Tailwind v4 · Vercel · No DB · No auth · No payments · OpenAI (`openai/gpt-4o-mini`) via Vercel AI Gateway
- **Server surface:** 1 API route (`POST /api/chat`), 0 server actions, no `middleware.ts`, no `vercel.json`
- **Personal data held:** None on server. Browser `localStorage` only: `blitz_preferences_v1` and `blitz_chats_v1` (max 25 conversations; base64 images stripped before saving)
- **Sent to third parties:** Vercel AI Gateway → OpenAI (messages, preferences, uploaded PNG/JPEG/WebP screenshots) · ESPN unofficial public API (league, date, team query, gameId, athlete search)
- **Assumed (not confirmed):** personal hobby/demo app; US-only audience; under CCPA/state-law thresholds; no revenue; no kids <13 targeted; `UPSTASH_REDIS_REST_*` unset in Vercel.

## Security findings
| # | Finding | Status | Severity | Where |
|---|---|---|---|---|
| 1 | Unauthenticated AI endpoint with in-memory fallback, no daily cap, no `maxTokens`, and unverified spend caps (`SEC-ACCESS-05`, `SEC-ABUSE-03`, `SEC-AI-02`, `SEC-ABUSE-04`) | CONFIRMED | High | `src/app/api/chat/route.ts:120-130,263-270`, `src/lib/rate-limit.ts:28-35,73-75,246-267` |
| 2 | `content` / `parts` inline `image` validation bypasses SVG allowlist & 4-image total cap (`SEC-FILE-01`, `SEC-AI-02`) | CONFIRMED (code) | Medium | `src/lib/rate-limit.ts:350-363`, `src/app/api/chat/route.ts:191-213` |
| 3 | Missing security headers in app config (`SEC-DEPLOY-01`) | CONFIRMED (code) / NOT CHECKED (live) | Medium | `next.config.ts:3` |
| 4 | `package-lock.json` is not committed to git (`SEC-SUPPLY-08`) | CONFIRMED | Medium | repo root |
| 5 | `favoriteTeams` interpolated into `system` prompt & unvalidated assistant `toolInvocations` (`SEC-AI-03`) | LIKELY | Low | `src/app/api/chat/route.ts:249`, `src/lib/rate-limit.ts:425-465` |
| 6 | Unbounded `espn.ts` fetches (no timeout, `cache: "no-store"` on ~11.7 MB NFL injuries, non-digit `gameId`) (`SEC-ABUSE-06`) | CONFIRMED | Low | `src/lib/espn.ts:357-359`, `src/app/api/chat/route.ts:293` |
| 7 | Markdown allows external `http(s)` `<img>` tags with no CSP `img-src` (`SEC-AI-06`) | LIKELY | Low | `src/app/page.tsx:900-984` |
| 8 | Client fallback error names internal env vars (`SEC-DEPLOY-08`) | CONFIRMED | Low | `src/app/page.tsx:178-179` |
| 9 | Tiny PNG passthrough (`<=350 KB`, `<=1400px`) skips canvas re-encode (`SEC-FILE-04`) | CONFIRMED | Low | `src/lib/image-attachments.ts:14,363-366` |
| 10 | `.gitignore` omits `.env.*` and `.claude/settings.local.json` (`SEC-SECRET-03`, `SEC-SECRET-09`) | CONFIRMED | Low | `.gitignore:1-7` |
| 11 | No server-side magic-byte check on uploaded base64 image payloads (`SEC-FILE-01`) | CONFIRMED | Low | `src/lib/image-attachments.ts:83-147` |

## Legal findings
### Applies to you now (launch hygiene)
| # | Gap | Law / Standard | Exposure | Who fixes |
|---|---|---|---|---|
| 1 | No privacy policy or notice disclosing AI/ESPN data flow & browser storage (`LAW-PRIV-01`, `LAW-PRIV-02`, `LAW-AI-01`) | FTC Act §5; CalOPPA hygiene | Low for personal hobby demo; order/notice risk if commercial | Assistant drafts `/privacy`; owner confirms email & ZDR |
| 2 | No `"AI can make mistakes"` disclaimer or `/terms` (`LAW-AI-02`, `LAW-TERMS-01`) | Misrepresentation / terms hygiene | Low for free hobby app | Assistant drafts `/terms` + micro-line; **lawyer** if monetized |
| 3 | Accessibility gaps: `HistoryDrawer` focus trap, unlabeled main chat `<input>`, low `focus-visible:ring-zinc-600` contrast (2.49:1), 20px icon targets (`LAW-A11Y-02`) | WCAG 2.1 / 2.2 AA | Active demand-letter risk once commercial US site | Assistant |
| 4 | Unofficial ESPN public API & `"ESPN"` reference wording (`LAW-IP-06`, `LAW-IP-03`) | ToS / nominative trademark use | API blocking or C&D if commercialized | Owner (licensed API / USPTO search); Assistant adds unaffiliated disclaimer |

### Doesn't apply to you yet
| Law | Why not | What would change that |
|---|---|---|
| **GDPR / UK GDPR / ePrivacy** | US-only English hobby site, no cookies/trackers | Translating/targeting EU/UK or adding analytics/ad pixels |
| **CCPA / CPRA & US state privacy laws** | Under revenue/visitor thresholds; no selling/sharing | Crossing 100k CA visitors/yr with pixels, $26.625M revenue, or selling data |
| **CIPA / wiretap / session replay / VPPA** | Zero ad pixels, replay, or video embeds | Adding GA/Meta/TikTok pixels or replay scripts |
| **EU AI Act Art. 50 / CA-NY companion laws** | US-only sports lookup tool (carved out under CA BPC 22601) | Offering to EU users or adding emotional companion features |
| **COPPA / BIPA / HIPAA / ROSCA / PCI / CAN-SPAM / DMCA** | No kids targeting, biometrics, health, payments, email/SMS, or public UGC | Adding accounts, payments, newsletters, or public posts |

## Disproofs & downgrades
- **`x-forwarded-for` leftmost IP spoofing (`SEC-ABUSE-05`):** Disproved on direct Vercel hosting (Vercel's edge overwrites `X-Forwarded-For`).
- **Next.js / React RSC CVEs (`SEC-SUPPLY-02`):** Disproved locally (`next@15.5.31` and `react@19.3.1` installed).
- **Git history secret regex hits (`3801f13`):** Disproved as documentation examples inside `.agents/skills/condom/references/*.md`.
- **SSRF via `espn.ts` (`SEC-INPUT-06`):** Disproved — hardcoded ESPN hosts, Zod enum allowlist, `encodeURIComponent` params.
- **Stored/DOM XSS via `ReactMarkdown` (`SEC-INPUT-02`):** Disproved — `react-markdown@10` escapes raw HTML and blocks `javascript:`/`vbscript:`.

## Checked and clear
- Zero leaked keys in `src/`, `scripts/`, `tests/`, `.next/static`, or git history.
- No DB / auth / payments / open redirects / MCP server / analytics trackers / source maps.
- Contrast passes on all primary/secondary text (`18.96:1`, `15.60:1`, `7.72:1`, `8.69:1` on `#22c55e`).

## Not checked
| What | Why |
|---|---|
| Live HTTP headers (`curl -sI`), `/.env`, `/.git/HEAD`, `npm audit --omit=dev` | Blocked by sandbox egress/TLS policy; run locally |
| Vercel Dashboard settings (Upstash env vars, Spend Management, AI Gateway ZDR, Preview Protection, WAF) | Requires owner dashboard access |
| Live rate-limit stress test & USPTO trademark search for "Blitz" | Avoided load/cost on prod; trademark check needs owner |

## Still open
- Awaiting owner approval (`"fix"`) to remediate findings from this report (and Standards/Spec reviews).
