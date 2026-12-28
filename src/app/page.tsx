"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "ai/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { searchTeams } from "@/lib/teams";
import {
  Activity,
  ArrowUp,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Newspaper,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";

const LEAGUES = [
  { key: "ALL", label: "All" },
  { key: "NFL", label: "NFL" },
  { key: "NBA", label: "NBA" },
  { key: "MLB", label: "MLB" },
  { key: "NHL", label: "NHL" },
  { key: "NCAAF", label: "NCAAF" },
  { key: "NCAAB", label: "NCAAB" },
  { key: "SOCCER", label: "Soccer" },
] as const;

type LeagueTab = (typeof LEAGUES)[number]["key"];

const PROMPTS_BY_LEAGUE: Record<
  LeagueTab,
  { tag: string; prompt: string }[]
> = {
  ALL: [
    { tag: "NFL", prompt: "What are today's NFL scores?" },
    {
      tag: "Matchup",
      prompt:
        "Compare the Chiefs and Bills right now, including records and next games.",
    },
    {
      tag: "Injuries",
      prompt: "Any big NBA injuries I should know about right now?",
    },
    {
      tag: "Rankings",
      prompt: "Who's in the college football Top 10 right now?",
    },
  ],
  NFL: [
    { tag: "Scores", prompt: "What are today's NFL scores?" },
    { tag: "Standings", prompt: "Give me the current NFL standings by division." },
    { tag: "News", prompt: "What's the biggest NFL news right now?" },
    { tag: "Matchup", prompt: "Compare the Eagles and 49ers right now." },
  ],
  NBA: [
    { tag: "Scores", prompt: "What are today's NBA scores?" },
    {
      tag: "Standings",
      prompt: "Who's leading the East and West in the NBA right now?",
    },
    { tag: "Injuries", prompt: "Any notable NBA injuries today?" },
    {
      tag: "Team",
      prompt: "How are the Lakers doing and when do they play next?",
    },
  ],
  MLB: [
    { tag: "Scores", prompt: "What are the latest MLB scores?" },
    { tag: "Standings", prompt: "Show me the MLB standings." },
    { tag: "News", prompt: "Any big MLB trades or headlines right now?" },
    { tag: "Matchup", prompt: "Compare the Yankees and Dodgers." },
  ],
  NHL: [
    {
      tag: "Scores",
      prompt: "Who's playing in the NHL today and what are the scores?",
    },
    { tag: "Standings", prompt: "Give me the current NHL standings." },
    { tag: "News", prompt: "What's the latest NHL news?" },
    { tag: "Injuries", prompt: "Any key NHL injuries right now?" },
  ],
  NCAAF: [
    { tag: "Rankings", prompt: "Who is ranked in the college football Top 15?" },
    { tag: "Scores", prompt: "What are today's college football scores?" },
    { tag: "News", prompt: "What's the biggest college football news right now?" },
    { tag: "Standings", prompt: "Give me the college football standings." },
  ],
  NCAAB: [
    {
      tag: "Rankings",
      prompt: "Show me the college basketball Top 15 rankings.",
    },
    { tag: "Scores", prompt: "What are today's college basketball scores?" },
    { tag: "News", prompt: "What's the latest college basketball news?" },
    { tag: "Team", prompt: "How is Duke doing and when do they play next?" },
  ],
  SOCCER: [
    { tag: "Scores", prompt: "What are the latest Premier League scores?" },
    { tag: "Table", prompt: "Show me the Premier League standings." },
    { tag: "News", prompt: "What's the latest soccer news?" },
    { tag: "Matchup", prompt: "Compare Arsenal and Liverpool." },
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
      return { label: "Team comparison", icon: Users };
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

const PREFS_STORAGE_KEY = "blitz_preferences_v1";
const FANTASY_FORMATS = ["None", "PPR", "Half-PPR", "Standard"] as const;
type FantasyFormat = (typeof FANTASY_FORMATS)[number];

interface BlitzPreferences {
  favoriteTeams: string[];
  fantasyFormat: FantasyFormat;
}

export default function HomePage() {
  const [activeLeague, setActiveLeague] = useState<LeagueTab>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [teamDraft, setTeamDraft] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const [correctionNote, setCorrectionNote] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<BlitzPreferences>({
    favoriteTeams: [],
    fantasyFormat: "None",
  });
  const endRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(
    () => searchTeams(teamDraft, prefs.favoriteTeams, 6),
    [teamDraft, prefs.favoriteTeams]
  );

  useEffect(() => {
    setActiveSuggestion(0);
  }, [teamDraft]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PREFS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<BlitzPreferences>;
        setPrefs({
          favoriteTeams: Array.isArray(parsed.favoriteTeams)
            ? parsed.favoriteTeams.filter((t): t is string => typeof t === "string")
            : [],
          fantasyFormat:
            parsed.fantasyFormat && FANTASY_FORMATS.includes(parsed.fantasyFormat)
              ? parsed.fantasyFormat
              : "None",
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updatePrefs = (next: BlitzPreferences) => {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const addTeam = (explicitName?: string) => {
    const typed = teamDraft.trim();
    const matched =
      explicitName ??
      suggestions[activeSuggestion]?.name ??
      suggestions[0]?.name;
    const cleaned = (matched ?? typed).trim();
    if (!cleaned) return;
    if (
      prefs.favoriteTeams.some((t) => t.toLowerCase() === cleaned.toLowerCase()) ||
      prefs.favoriteTeams.length >= 12
    ) {
      setTeamDraft("");
      setShowSuggestions(false);
      return;
    }

    if (
      typed &&
      matched &&
      !explicitName &&
      !matched.toLowerCase().includes(typed.toLowerCase())
    ) {
      setCorrectionNote(`Corrected "${typed}" → ${matched}`);
      setTimeout(() => setCorrectionNote(null), 3500);
    } else {
      setCorrectionNote(null);
    }

    updatePrefs({ ...prefs, favoriteTeams: [...prefs.favoriteTeams, cleaned] });
    setTeamDraft("");
    setShowSuggestions(false);
  };

  const removeTeam = (team: string) => {
    updatePrefs({
      ...prefs,
      favoriteTeams: prefs.favoriteTeams.filter((t) => t !== team),
    });
  };

  const hasPrefs =
    prefs.favoriteTeams.length > 0 || prefs.fantasyFormat !== "None";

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
    body: {
      preferences: {
        favoriteTeams: prefs.favoriteTeams,
        fantasyFormat: prefs.fantasyFormat === "None" ? undefined : prefs.fantasyFormat,
      },
    },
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
    <div className="flex min-h-screen flex-col bg-[#0a0a0b] text-[#f4f4f5]">
      {/* Solid Hairline Header */}
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-[#0a0a0b]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#22c55e] text-[#0a0a0b]">
              <Zap className="h-4 w-4 fill-[#0a0a0b]" strokeWidth={1.75} />
            </div>
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-display text-base font-semibold tracking-tight text-zinc-100">
                Blitz
              </h1>
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                Live sports
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPrefsOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                prefsOpen
                  ? "border-zinc-600 bg-zinc-800 text-zinc-50"
                  : "border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
              My teams
              {hasPrefs && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
              )}
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                New chat
              </button>
            )}
          </div>
        </div>

        {/* Solid Flat Preferences Drawer */}
        {prefsOpen && (
          <div className="border-t border-zinc-800 bg-[#0e0e10]">
            <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
              <div className="flex-1">
                <label
                  htmlFor="fav-team-input"
                  className="text-xs font-medium text-zinc-300"
                >
                  Favorite teams
                </label>
                <div className="relative mt-2">
                  <div className="flex gap-2">
                    <input
                      id="fav-team-input"
                      autoComplete="off"
                      value={teamDraft}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowSuggestions(false), 120)}
                      onChange={(e) => {
                        setTeamDraft(e.target.value);
                        setShowSuggestions(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown" && suggestions.length > 0) {
                          e.preventDefault();
                          setActiveSuggestion((i) => (i + 1) % suggestions.length);
                        } else if (e.key === "ArrowUp" && suggestions.length > 0) {
                          e.preventDefault();
                          setActiveSuggestion(
                            (i) => (i - 1 + suggestions.length) % suggestions.length
                          );
                        } else if (e.key === "Escape") {
                          setShowSuggestions(false);
                        } else if (e.key === "Enter") {
                          e.preventDefault();
                          addTeam();
                        }
                      }}
                      placeholder="Add a team (e.g. Chiefs, Lakers)"
                      className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-zinc-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addTeam()}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-700"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Add
                    </button>
                  </div>

                  {/* Instant Fuzzy Autocomplete Dropdown */}
                  {showSuggestions && teamDraft.trim().length > 0 && (
                    <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-zinc-700 bg-[#121215]">
                      {suggestions.length > 0 ? (
                        <ul className="divide-y divide-zinc-800/80">
                          {suggestions.map((team, idx) => {
                            const active = idx === activeSuggestion;
                            return (
                              <li key={`${team.league}-${team.name}`}>
                                <button
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    addTeam(team.name);
                                  }}
                                  onMouseEnter={() => setActiveSuggestion(idx)}
                                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors ${
                                    active
                                      ? "bg-zinc-800 text-zinc-50"
                                      : "text-zinc-200 hover:bg-zinc-800/60"
                                  }`}
                                >
                                  <span>{team.name}</span>
                                  <span className="text-xs text-zinc-400">
                                    {team.league}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="px-3 py-2 text-xs text-zinc-400">
                          No matching team found — press Add to save &quot;{teamDraft.trim()}&quot; anyway.
                        </p>
                      )}
                    </div>
                  )}
                </div>
                {correctionNote && (
                  <p className="mt-1.5 text-xs text-[#22c55e]">
                    {correctionNote}
                  </p>
                )}
                {prefs.favoriteTeams.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {prefs.favoriteTeams.map((team) => (
                      <span
                        key={team}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-200"
                      >
                        {team}
                        <button
                          type="button"
                          onClick={() => removeTeam(team)}
                          aria-label={`Remove ${team}`}
                          className="text-zinc-400 hover:text-zinc-100"
                        >
                          <X className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="shrink-0">
                <span className="text-xs font-medium text-zinc-300">
                  Fantasy format
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {FANTASY_FORMATS.map((fmt) => {
                    const active = prefs.fantasyFormat === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => updatePrefs({ ...prefs, fantasyFormat: fmt })}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-[#22c55e] bg-[#22c55e] text-[#0a0a0b]"
                            : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
                        }`}
                      >
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-36 pt-8 sm:px-6">
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col items-start py-6">
            <h2 className="font-display max-w-xl text-balance text-3xl font-semibold tracking-tight text-zinc-50 sm:text-5xl sm:leading-[1.08]">
              Ask anything happening in sports right now.
            </h2>

            <p className="mt-4 max-w-lg text-pretty text-base leading-relaxed text-zinc-400">
              Live scores, standings, injuries, schedules, rosters, and head-to-head matchups pulled directly from ESPN.
            </p>

            {/* Minimal Underline League Tabs */}
            <nav
              aria-label="Filter league suggestions"
              className="mt-10 flex w-full gap-5 overflow-x-auto border-b border-zinc-800"
            >
              {LEAGUES.map((league) => {
                const active = activeLeague === league.key;
                return (
                  <button
                    key={league.key}
                    type="button"
                    onClick={() => setActiveLeague(league.key)}
                    className={`shrink-0 border-b-2 pb-2.5 text-sm font-medium transition-colors ${
                      active
                        ? "border-[#22c55e] text-zinc-50"
                        : "border-transparent text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {league.label}
                  </button>
                );
              })}
            </nav>

            {/* Editorial Hairline Prompt Rows (no identical card grid) */}
            <div className="w-full divide-y divide-zinc-800/80 border-b border-zinc-800/80">
              {quickPrompts.map((item) => (
                <button
                  key={item.prompt}
                  type="button"
                  onClick={() => append({ role: "user", content: item.prompt })}
                  className="group flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:bg-zinc-900/50 sm:px-2"
                >
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
                    <span className="w-20 shrink-0 text-xs font-medium text-zinc-400">
                      {item.tag}
                    </span>
                    <span className="text-sm text-zinc-100 group-hover:text-white">
                      {item.prompt}
                    </span>
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-zinc-500 transition-colors group-hover:text-[#22c55e]"
                    strokeWidth={1.75}
                  />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((m) => {
              const isUser = m.role === "user";
              const rawToolInvocations = m.toolInvocations ?? [];
              // Deduplicate tool badges by toolName (keeping latest state)
              const toolInvocations = Array.from(
                new Map(rawToolInvocations.map((inv) => [inv.toolName, inv])).values()
              );
              const cleanContent = m.content
                ? m.content
                    .replace(/<br\s*\/?>/gi, " · ")
                    .replace(/(\d+)\s*-\s*(\d+)/g, "$1\u00A0–\u00A0$2")
                : "";

              return (
                <div
                  key={m.id}
                  className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-900 border border-zinc-800 text-[#22c55e]">
                      <Zap className="h-3.5 w-3.5 fill-[#22c55e]" strokeWidth={1.75} />
                    </div>
                  )}

                  <div
                    className={`group flex max-w-[85%] flex-col gap-2 ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    {/* Live Tool-Activity Status (neutral borders) */}
                    {!isUser && toolInvocations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {toolInvocations.map((inv) => {
                          const meta = getToolMeta(inv.toolName);
                          const Icon = meta.icon;
                          const done = inv.state === "result";
                          return (
                            <span
                              key={inv.toolCallId}
                              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-300"
                            >
                              {done ? (
                                <CheckCircle2
                                  className="h-3 w-3 text-[#22c55e]"
                                  strokeWidth={1.75}
                                />
                              ) : (
                                <Loader2
                                  className="h-3 w-3 animate-spin text-zinc-400"
                                  strokeWidth={1.75}
                                />
                              )}
                              <Icon className="h-3 w-3 text-zinc-400" strokeWidth={1.75} />
                              {meta.label}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Message Surface */}
                    {m.content &&
                      (isUser ? (
                        <div className="whitespace-pre-wrap rounded-2xl bg-zinc-100 px-4 py-2.5 text-sm font-medium leading-relaxed text-zinc-950">
                          {m.content}
                        </div>
                      ) : (
                        <div className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-sm leading-relaxed text-zinc-100">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              p: ({ children }) => (
                                <p className="mb-3 last:mb-0 text-zinc-200">
                                  {children}
                                </p>
                              ),
                              strong: ({ children }) => (
                                <strong className="font-semibold text-zinc-50">
                                  {children}
                                </strong>
                              ),
                              h1: ({ children }) => (
                                <h1 className="font-display mb-2 mt-3 text-base font-semibold text-zinc-50 first:mt-0">
                                  {children}
                                </h1>
                              ),
                              h2: ({ children }) => (
                                <h2 className="font-display mb-2 mt-3 text-sm font-semibold text-zinc-50 first:mt-0">
                                  {children}
                                </h2>
                              ),
                              h3: ({ children }) => (
                                <h3 className="font-display mb-1.5 mt-3 text-sm font-semibold text-zinc-100 first:mt-0">
                                  {children}
                                </h3>
                              ),
                              ul: ({ children }) => (
                                <ul className="mb-3 list-disc space-y-1.5 pl-4 text-zinc-200 last:mb-0">
                                  {children}
                                </ul>
                              ),
                              ol: ({ children }) => (
                                <ol className="mb-3 list-decimal space-y-1.5 pl-4 text-zinc-200 last:mb-0">
                                  {children}
                                </ol>
                              ),
                              li: ({ children }) => (
                                <li className="leading-relaxed">{children}</li>
                              ),
                              table: ({ children }) => (
                                <div className="my-3 overflow-x-auto rounded-xl border border-zinc-800 bg-[#0a0a0b]">
                                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                                    {children}
                                  </table>
                                </div>
                              ),
                              thead: ({ children }) => (
                                <thead className="border-b border-zinc-800 bg-zinc-900">
                                  {children}
                                </thead>
                              ),
                              th: ({ children }) => (
                                <th className="whitespace-nowrap px-3.5 py-2.5 text-xs font-semibold text-zinc-400">
                                  {children}
                                </th>
                              ),
                              tbody: ({ children }) => (
                                <tbody className="divide-y divide-zinc-800/80">
                                  {children}
                                </tbody>
                              ),
                              tr: ({ children }) => (
                                <tr className="transition-colors hover:bg-zinc-900/50">
                                  {children}
                                </tr>
                              ),
                              td: ({ children }) => (
                                <td className="px-3.5 py-2.5 align-top tabular-nums text-zinc-200 first:whitespace-nowrap">
                                  {children}
                                </td>
                              ),
                              code: ({ children }) => (
                                <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-100">
                                  {children}
                                </code>
                              ),
                              hr: () => (
                                <hr className="my-3 border-zinc-800" />
                              ),
                            }}
                          >
                            {cleanContent}
                          </ReactMarkdown>
                        </div>
                      ))}

                    {!isUser && m.content && !isLoading && (
                      <button
                        type="button"
                        onClick={() => handleCopy(m.id, m.content)}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-200"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="h-3 w-3 text-[#22c55e]" strokeWidth={1.75} />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" strokeWidth={1.75} />
                            Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading && messages[messages.length - 1]?.role === "user" && (
              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-[#22c55e]">
                  <Zap className="h-3.5 w-3.5 fill-[#22c55e]" strokeWidth={1.75} />
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-sm text-zinc-300">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-zinc-400"
                    strokeWidth={1.75}
                  />
                  Checking live data...
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-red-400">
                  <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
                </div>
                <div className="max-w-[85%] rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-red-300">
                  {error.message ||
                    "Something went wrong. Check your AI_GATEWAY_API_KEY or OPENAI_API_KEY in Vercel Environment Variables."}
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </main>

      {/* Solid Flat Input Dock (outer 20px, padding 8px -> inner 12px) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-800 bg-[#0a0a0b] py-4">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="flex items-center gap-2 rounded-[20px] border border-zinc-700 bg-zinc-900 p-2 pl-4 transition-colors focus-within:border-zinc-500">
            <input
              value={input}
              onChange={handleInputChange}
              placeholder={
                activeLeague === "ALL"
                  ? "Ask Blitz about scores, injuries, trades, or matchups..."
                  : `Ask Blitz about ${activeLeague}...`
              }
              className="flex-1 bg-transparent py-1.5 text-sm text-zinc-100 placeholder-zinc-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#22c55e] text-[#0a0a0b] transition-opacity hover:opacity-90 disabled:opacity-30"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.25} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
