"use client";

import { useChat } from "ai/react";
import { Flame, Send, Trophy } from "lucide-react";

const QUICK_PROMPTS = [
  "What are today's NFL scores?",
  "Give me the latest NBA scores and standings talk",
  "Any breaking MLB news right now?",
  "Who is playing in the NHL today?",
];

export default function HomePage() {
  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    append,
    error,
  } = useChat({
    api: "/api/chat",
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-6">
      <header className="mb-6 flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">Live Sports AI</h1>
            <p className="text-xs text-slate-400">
              Real-time ESPN scores, breaking news & sports Q&amp;A
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Live
        </span>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto pb-6">
        {messages.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="mb-3 flex items-center gap-2 text-emerald-400">
              <Flame className="h-4 w-4" />
              <span className="text-sm font-medium">Ask anything sports-related</span>
            </div>
            <p className="mb-5 text-sm text-slate-400">
              Ask about live scores, today&apos;s matchups, breaking trades, stats, rules, or sports history.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => append({ role: "user", content: prompt })}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-left text-sm text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-800 bg-slate-900 text-slate-100"
                }`}
              >
                {m.content}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-400">
              Checking live sports data...
            </div>
          </div>
        )}

        {error && (
          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-2xl border border-red-500/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">
              Could not get a response: {error.message || "Check your AI_GATEWAY_API_KEY or OPENAI_API_KEY in Vercel Environment Variables."}
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="sticky bottom-4 flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/95 p-2 shadow-lg backdrop-blur"
      >
        <input
          value={input}
          onChange={handleInputChange}
          placeholder="Ask about live scores, players, trades, or rules..."
          className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </main>
  );
}
