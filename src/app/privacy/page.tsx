import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy — Blitz",
  description: "How Blitz handles your messages, screenshots, and browser storage.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-12 text-zinc-200 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-zinc-100"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        Back to Blitz
      </Link>

      <h1 className="font-display mt-8 text-3xl font-semibold tracking-tight text-zinc-50">
        Privacy Notice
      </h1>
      <p className="mt-2 text-xs text-zinc-400">
        Draft — Effective December 28, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-300">
        <section>
          <h2 className="font-display text-base font-semibold text-zinc-100">
            What stays in your browser
          </h2>
          <p className="mt-2">
            Blitz has no user accounts and no server-side database. Your favorite
            teams, fantasy scoring format, and up to 25 saved chat transcripts are
            stored only in your browser&apos;s <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs">localStorage</code>.
            Uploaded image data URLs are stripped before chats are saved locally.
            Clearing your browser storage removes them immediately. Chats you have
            with Blitz inside Apex-NGS are saved apart from those on this site,
            and some browsers delete them when you close the browser.
          </p>
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-zinc-100">
            What is sent to third parties
          </h2>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li>
              <strong>OpenAI via Vercel AI Gateway:</strong> When you send a
              message, your prompt, recent conversation history, saved team and
              fantasy preferences, and any attached screenshots (PNG, JPEG, or
              WebP) are sent to OpenAI through Vercel AI Gateway to generate a
              reply. Please do not upload sensitive personal documents or IDs.
            </li>
            <li>
              <strong>ESPN public sports APIs:</strong> When Blitz checks live
              scores, standings, schedules, rosters, injuries, or news, it sends
              sports query parameters (such as league, team name, date, or player
              name) to ESPN&apos;s public endpoints.
            </li>
            <li>
              <strong>Apex-NGS:</strong> When Blitz looks up Next Gen Stats,
              scouting reports, or fantasy projections, it sends the player
              names or search words to Apex-NGS, and nothing about you.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-zinc-100">
            Cookies, ads, and trackers
          </h2>
          <p className="mt-2">
            Blitz does not use advertising pixels, session replay tools,
            third-party analytics scripts, or tracking cookies. Fonts are hosted
            directly with the app.
          </p>
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-zinc-100">
            Rate limiting
          </h2>
          <p className="mt-2">
            To protect the service from automated abuse, your IP address is
            processed temporarily in memory (or in Redis when configured) to
            enforce request limits.
          </p>
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-zinc-100">
            Affiliation
          </h2>
          <p className="mt-2">
            Blitz is an independent sports assistant and is not affiliated with,
            sponsored by, or endorsed by ESPN or any sports league.
          </p>
        </section>
      </div>
    </main>
  );
}
