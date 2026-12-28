"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "ai/react";
import {
  Activity,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Newspaper,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Users,
  Zap,
  Calendar,
  Search,
  BarChart3,
} from "lucide-react";

const LEAGUES = [
  { key: "ALL", label: "All Sports" },
  { key: "NFL", label: "NFL" },
  { key: "NBA", label: "NBA" },
  { key: "MLB", label: "MLB" },
  { key: "NHL", label: "NHL" },
  { key: "NCAAF", label: "NCAAF" },
  { key: "NCAAB", label: "NCAAB" },
  { key: "SOCCER", label: "Soccer" },
] as const;

type LeagueTab = (typeof LEAGUES)[number]["key"];

const PROMPTS_BY_LEAGUE: Record<LeagueTab, { label: string; prompt: string }[]> = {
  ALL: [
    { label: "Live NFL Scores", prompt: "What are today's NFL scores?" },
    { label: "Compare Chiefs vs Bills", prompt: "Compare the Chiefs and Bills right now, including records and next games." },
    { label: "NBA Injury Report", prompt: "Any big NBA injuries I should know about right now?" },
    { label: "College Football Top 25", prompt: "Who's in the college football Top 10 right now?" },
  ],
  NFL: [
    { label: "Today's Scores", prompt: "What are today's NFL scores?" },
    { label: "Standings", prompt: "Give me the current NFL standings by division." },
    { label: "Breaking News", prompt: "What's the biggest NFL news right now?" },
    { label: "Team Comparison", prompt: "Compare the Eagles and 49ers right now." },
  ],
  NBA: [
    { label: "Today's Scores", prompt: "What are today's NBA scores?" },
    { label: "Standings", prompt: "Who's leading the East and West in the NBA right now?" },
    { label: "Injuries", prompt: "Any notable NBA injuries today?" },
    { label: "Lakers Update", prompt: "How are the Lakers doing and when do they play next?" },
  ],
  MLB: [
    { label: "Scores", prompt: "What are the latest MLB scores?" },
    { label: "Standings", prompt: "Show me the MLB standings." },
    { label: "Breaking News", prompt: "Any big MLB trades or headlines right now?" },
    { label: "Yankees vs Dodgers", prompt: "Compare the Yankees and Dodgers." },
  ],
  NHL: [
    { label: "Today's Scores", prompt: "Who's playing in the NHL today and what are the scores?" },
    { label: "Standings", prompt: "Give me the current NHL standings." },
    { label: "News", prompt: "What's the latest NHL news?" },
    { label: "Injuries", prompt: "Any key NHL injuries right now?" },
  ],
  NCAAF: [
    { label: "Top 25 Rankings", prompt: "Who is ranked in the college football Top 15?" },
    { label: "Scores", prompt: "What are today's college football scores?" },
    { label: "News", prompt: "What's the biggest college football news right now?" },
    { label: "Standings", prompt: "Give me the college football standings." },
  ],
  NCAAB: [
    { label: "Top 25 Rankings", prompt: "Show me the college basketball Top 15 rankings." },
    { label: "Scores", prompt: "What are today's college basketball scores?" },
    { label: "News", prompt: "What's the latest college basketball news?" },
    { label: "Duke Update", prompt: "How is Duke doing and when do they play next?" },
  ],
  SOCCER: [
    { label: "Premier League Scores", prompt: "What are the latest Premier League scores?" },
    { label: "Table / Standings", prompt: "Show me the Premier League standings." },
    { label: "News", prompt: "What's the latest soccer news?" },
    { label: "Arsenal vs Liverpool", prompt: "Compare Arsenal and Liverpool." },
  ],
};

function getToolMeta(toolName: string) {
  switch (toolName) {
    case "get_live_scores":
      return { label: "Live scores", icon: Activity };
    case "get_game_summary":
      return { label: "Game summary", icon: BarChart3 };
    case "get_sports_news":
      return { label: "Breaking news", icon: Newspaper };
    case "get_standings":
      return { label: "Standings", icon: Trophy };
    case "get_team_info":
      return { label: "Team lookup", icon: Sparkles };
    case "compare_teams":
      return { label: "Comparing teams", icon: Users };
    case "get_team_schedule":
      return { label: "Schedule", icon: Calendar };
    case "get_team_roster":
      return { label: "Roster", icon: Users };
    case "get_injuries":
      return { label: "Injury report", icon: ShieldAlert };
    case "search_players":
      return { label: "Player search", icon: Search };
    case "get_rankings":
      return { label: "Top 25 rankings", icon: Trophy };
    default:
      return { label: toolName.replace(/_/g, " "), icon: Zap };
  }
}

export default function HomePage() {
  const [activeLeague, setActiveLeague] = useState<LeagueTab>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    append,
    setMessages,
    error,
  } = useChat({
    api: "/api/chat",
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard errors in restricted browsers
    }
  };

  const quickPrompts = PROMPTS_BY_LEAGUE[activeLeague];

  return (
    <div className="flex min-h-screen flex-col">
      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#060911]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20">
              <Zap className="h-5 w-5 fill-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">
                  Blitz
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  Live
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Real-time scores, standings, injuries &amp; sports talk
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New chat
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-32 pt-6 sm:px-6">
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col items-center py-8 text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1 text-xs font-medium text-slate-300 backdrop-blur">
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              11 live ESPN tools connected
            </div>

            <h2 className="max-w-xl bg-gradient-to-b from-white via-white to-slate-400 bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-5xl">
              Your chill, always-live sports buddy.
            </h2>

            <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
              Ask Blitz about live scores, box score leaders, injury reports, standings, schedules, rosters, or head-to-head matchups across every major league.
            </p>

            {/* League Pill Selector */}
            <div className="mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-1.5">
              {LEAGUES.map((league) => {
                const active = activeLeague === league.key;
                return (
                  <button
                    key={league.key}
                    type="button"
                    onClick={() => setActiveLeague(league.key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25"
                        : "border border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    {league.label}
                  </button>
                );
              })}
            </div>

            {/* Starter Prompt Grid */}
            <div className="mt-6 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
              {quickPrompts.map((item) => (
                <button
                  key={item.prompt}
                  type="button"
                  onClick={() => append({ role: "user", content: item.prompt })}
                  className="group flex flex-col items-start rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 text-left backdrop-blur transition hover:-translate-y-0.5 hover:border-emerald-500/40 hover:bg-white/[0.05]"
                >
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400/90 group-hover:text-emerald-300">
                    {item.label}
                  </span>
                  <span className="mt-1.5 text-sm text-slate-300 group-hover:text-white">
                    {item.prompt}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((m) => {
              const isUser = m.role === "user";
              const toolInvocations = m.toolInvocations ?? [];

              return (
                <div
                  key={m.id}
                  className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && (
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow shadow-emerald-500/20">
                      <Zap className="h-4 w-4 fill-slate-950" />
                    </div>
                  )}

                  <div
                    className={`group flex max-w-[85%] flex-col gap-2 ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    {/* Live Tool-Activity Pills */}
                    {!isUser && toolInvocations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {toolInvocations.map((inv) => {
                          const meta = getToolMeta(inv.toolName);
                          const Icon = meta.icon;
                          const done = inv.state === "result";
                          return (
                            <span
                              key={inv.toolCallId}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                done
                                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                                  : "border-cyan-500/25 bg-cyan-500/10 text-cyan-200"
                              }`}
                            >
                              {done ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              <Icon className="h-3 w-3 opacity-80" />
                              {meta.label}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Message Bubble */}
                    {m.content && (
                      <div
                        className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isUser
                            ? "bg-gradient-to-r from-emerald-500 to-teal-500 font-medium text-slate-950 shadow-lg shadow-emerald-500/15"
                            : "border border-white/[0.08] bg-white/[0.035] text-slate-100 backdrop-blur"
                        }`}
                      >
                        {m.content}
                      </div>
                    )}

                    {/* Copy Button for Assistant Messages */}
                    {!isUser && m.content && !isLoading && (
                      <button
                        type="button"
                        onClick={() => handleCopy(m.id, m.content)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-500 opacity-0 transition hover:bg-white/[0.05] hover:text-slate-300 group-hover:opacity-100"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading &&
              messages[messages.length - 1]?.role === "user" && (
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950">
                    <Zap className="h-4 w-4 fill-slate-950" />
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.035] px-4 py-3 text-sm text-slate-400 backdrop-blur">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                    Blitz is checking the wire...
                  </div>
                </div>
              )}

            {error && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-red-400">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div className="max-w-[85%] rounded-2xl border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200 backdrop-blur">
                  {error.message ||
                    "Something went wrong. Check your AI_GATEWAY_API_KEY or OPENAI_API_KEY in Vercel Environment Variables."}
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </main>

      {/* Floating Input Dock */}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#060911] via-[#060911]/95 to-transparent pb-5 pt-6">
        <form
          onSubmit={handleSubmit}
          className="mx-auto max-w-4xl px-4 sm:px-6"
        >
          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.1] bg-[#0c1220]/90 p-2 pl-4 shadow-2xl shadow-black/50 backdrop-blur-xl transition focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/15">
            <input
              value={input}
              onChange={handleInputChange}
              placeholder={
                activeLeague === "ALL"
                  ? "Ask Blitz about scores, injuries, trades, or matchups..."
                  : `Ask Blitz anything about ${activeLeague}...`
              }
              className="flex-1 bg-transparent py-2 text-sm text-white placeholder-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-md shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-35 disabled:shadow-none"
            >
              <ArrowUp className="h-5 w-5 stroke-[2.5]" />
            </button>
          </div>
          <p className="mt-2 text-center text-[11px] text-slate-500">
            Powered by live ESPN data · Built for speed on game day
          </p>
        </form>
      </div>
    </div>
  );
}
