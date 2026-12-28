import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms — Blitz",
  description: "Terms of use and AI disclaimer for Blitz.",
};

export default function TermsPage() {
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
        Terms of Use
      </h1>
      <p className="mt-2 text-xs text-zinc-400">
        Draft — Effective December 28, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-300">
        <section>
          <h2 className="font-display text-base font-semibold text-zinc-100">
            AI accuracy &amp; informational use
          </h2>
          <p className="mt-2">
            Blitz is an AI-powered sports assistant provided for informational
            and entertainment purposes only. AI responses can be wrong, outdated,
            or incomplete—even when pulling live data. Do not rely on Blitz as
            gambling, financial, legal, or medical advice.
          </p>
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-zinc-100">
            Acceptable use
          </h2>
          <p className="mt-2">
            Do not abuse, scrape, overload, or attempt to bypass rate limits on
            Blitz. Do not upload illegal content, malware, or sensitive personal
            information.
          </p>
        </section>

        <section>
          <h2 className="font-display text-base font-semibold text-zinc-100">
            No warranties or affiliation
          </h2>
          <p className="mt-2">
            Blitz is provided &quot;as is&quot; without warranties of uptime or
            accuracy. Blitz is not affiliated with, sponsored by, or endorsed by
            ESPN, the NFL, NBA, MLB, NHL, WNBA, NCAA, or any sports team.
          </p>
        </section>
      </div>
    </main>
  );
}
