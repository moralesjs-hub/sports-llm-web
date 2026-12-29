"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useChat } from "ai/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { ImageAttachmentBar } from "@/components/ImageAttachmentBar";
import {
  clearAllConversations,
  deleteConversation,
  loadConversations,
  saveConversations,
  upsertConversation,
  type SavedConversation,
} from "@/lib/chat-history";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_COUNT,
  compressImageToDataUrl,
  extractImageFiles,
  type PendingImage,
} from "@/lib/image-attachments";
import { questionFromApex } from "@/lib/apex";
import { JUST_TALK } from "@/lib/look-up-first";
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
  History,
  Image as ImageIcon,
  ImagePlus,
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
    {
      tag: "Player",
      prompt: "What does the box score miss about Ja'Marr Chase this season?",
    },
    { tag: "Team", prompt: "Are the Bears as good as their record?" },
    { tag: "NFL", prompt: "What are today's NFL scores?" },
    {
      tag: "Injuries",
      prompt: "Any big NBA injuries I should know about right now?",
    },
  ],
  NFL: [
    { tag: "Scores", prompt: "What are today's NFL scores?" },
    { tag: "Standings", prompt: "Give me the current NFL standings by division." },
    {
      tag: "Player",
      prompt: "Which receivers get open the most this season?",
    },
    { tag: "Team", prompt: "Which is better, the Eagles' offense or defense?" },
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
    case "query_ngs_metrics":
      return { label: "Next Gen Stats", icon: BarChart3 };
    case "get_fantasy_outlook":
      return { label: "Fantasy outlook", icon: Trophy };
    case "get_team_figures":
      return { label: "Team figures", icon: BarChart3 };
    case "recent_games":
      return { label: "Recent games", icon: Calendar };
    case "role_trend":
      return { label: "Role trend", icon: Activity };
    case "opponent_allowed":
      return { label: "Matchup", icon: ShieldAlert };
    case "with_without_teammate":
      return { label: "With and without", icon: Users };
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

function formatChatError(rawMessage: string | undefined): string {
  const fallback = "Something went wrong. Please try again in a moment.";
  if (!rawMessage) return fallback;
  try {
    const parsed = JSON.parse(rawMessage) as { error?: unknown };
    if (typeof parsed.error === "string" && parsed.error.trim().length > 0) {
      return parsed.error;
    }
  } catch {
    // Not JSON; sanitize below
  }
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith("<") || trimmed.length > 260) {
    return "Request failed unexpectedly. Please try again.";
  }
  return trimmed;
}

function createConversationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function HomePage() {
  const [activeLeague, setActiveLeague] = useState<LeagueTab>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<SavedConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [teamDraft, setTeamDraft] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const [correctionNote, setCorrectionNote] = useState<string | null>(null);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [prefs, setPrefs] = useState<BlitzPreferences>({
    favoriteTeams: [],
    fantasyFormat: "None",
  });
  const prefsRef = useRef<BlitzPreferences>(prefs);
  const prefsBody = () => ({
    favoriteTeams: prefsRef.current.favoriteTeams,
    fantasyFormat: prefsRef.current.fantasyFormat === "None" ? undefined : prefsRef.current.fantasyFormat,
  });
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const conversationsRef = useRef<SavedConversation[]>([]);
  const skipNextSaveRef = useRef(false);
  const lastSubmittedImagesRef = useRef<PendingImage[]>([]);
  const activeConvIdRef = useRef<string | null>(null);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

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
        const loaded: BlitzPreferences = {
          favoriteTeams: Array.isArray(parsed.favoriteTeams)
            ? parsed.favoriteTeams.filter((t): t is string => typeof t === "string")
            : [],
          fantasyFormat:
            parsed.fantasyFormat && FANTASY_FORMATS.includes(parsed.fantasyFormat)
              ? parsed.fantasyFormat
              : "None",
        };
        prefsRef.current = loaded;
        setPrefs(loaded);
      }
    } catch {
      // Ignore storage errors
    }
    setConversations(loadConversations());
    setHistoryLoaded(true);
  }, []);

  const updatePrefs = (next: BlitzPreferences) => {
    prefsRef.current = next;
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
    stop,
    append,
    setInput,
    setMessages,
    error,
  } = useChat({
    api: "/blitz/api/chat",
    keepLastMessageOnError: false,
    body: {
      preferences: prefsBody(),
    },
    onError: () => {
      if (lastSubmittedImagesRef.current.length > 0) {
        setPendingImages(lastSubmittedImagesRef.current);
        lastSubmittedImagesRef.current = [];
      }
    },
    onFinish: () => {
      lastSubmittedImagesRef.current = [];
    },
  });

  // Auto-save completed non-empty chats to localStorage (no side effects inside updater)
  useEffect(() => {
    if (!historyLoaded || isLoading || error || messages.length === 0) return;

    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    const lastMsg = messages[messages.length - 1];
    // Skip saving truncated/empty assistant turns (e.g. upstream 5 RPM limit after tool call)
    if (lastMsg?.role === "assistant" && !lastMsg.content.trim()) {
      return;
    }

    const id = activeConvId ?? createConversationId();
    if (!activeConvId) {
      setActiveConvId(id);
      return;
    }

    const prev = conversationsRef.current;
    const existing = prev.find((c) => c.id === id);
    const next = upsertConversation(prev, {
      id,
      messages,
      existingCreatedAt: existing?.createdAt,
    });
    conversationsRef.current = next;
    saveConversations(next);
    setConversations(next);
  }, [historyLoaded, isLoading, error, messages, activeConvId]);

  const startNewChat = () => {
    stop();
    skipNextSaveRef.current = false;
    lastSubmittedImagesRef.current = [];
    setMessages([]);
    setActiveConvId(null);
    setPendingImages([]);
    setImageError(null);
    setHistoryOpen(false);
  };

  const selectConversation = (conv: SavedConversation) => {
    stop();
    skipNextSaveRef.current = conv.messages.length > 0;
    lastSubmittedImagesRef.current = [];
    setActiveConvId(conv.id);
    setMessages(conv.messages);
    setPendingImages([]);
    setImageError(null);
  };

  const handleDeleteConversation = (id: string) => {
    const next = deleteConversation(conversationsRef.current, id);
    conversationsRef.current = next;
    saveConversations(next);
    setConversations(next);
    if (activeConvIdRef.current === id) {
      stop();
      skipNextSaveRef.current = false;
      setMessages([]);
      setActiveConvId(null);
    }
  };

  const handleClearAllConversations = () => {
    stop();
    skipNextSaveRef.current = false;
    clearAllConversations();
    conversationsRef.current = [];
    setConversations([]);
    setMessages([]);
    setActiveConvId(null);
  };

  const addImageFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setImageError(null);
    const remaining = MAX_IMAGE_COUNT - pendingImages.length;
    if (remaining <= 0) {
      setImageError(`You can attach up to ${MAX_IMAGE_COUNT} images per message.`);
      return;
    }
    const queue = files.slice(0, remaining);
    if (files.length > remaining) {
      setImageError(`Only the first ${remaining} image(s) were added (max ${MAX_IMAGE_COUNT}).`);
    }

    setIsProcessingImages(true);
    try {
      const processed: PendingImage[] = [];
      for (const file of queue) {
        try {
          const item = await compressImageToDataUrl(file);
          processed.push(item);
        } catch (err) {
          setImageError(
            err instanceof Error ? err.message : "Could not process that image."
          );
        }
      }
      if (processed.length > 0) {
        setPendingImages((prev) => [...prev, ...processed].slice(0, MAX_IMAGE_COUNT));
      }
    } finally {
      setIsProcessingImages(false);
    }
  };

  const askPrompt = (prompt: string) => {
    skipNextSaveRef.current = false;
    if (!activeConvId) {
      setActiveConvId(createConversationId());
    }
    void append({ role: "user", content: prompt }, { body: { preferences: prefsBody() } });
  };

  // Inside Apex: its page can hand over a question, and Escape closes the popup there.
  const [embedded, setEmbedded] = useState(false);
  const inApexRef = useRef({ ask: askPrompt, escape: () => {} });
  inApexRef.current = {
    // While an answer is on its way the question waits in the field.
    ask: isLoading ? setInput : askPrompt,
    escape: () => {
      if (!historyOpen && !prefsOpen) window.parent.postMessage({ type: "blitz:close" }, "*");
    },
  };
  useEffect(() => {
    if (!historyLoaded || window.parent === window) return;
    setEmbedded(true);
    const onMessage = (event: MessageEvent) => {
      const question = questionFromApex(event, window.parent, window.location.origin);
      if (question) inApexRef.current.ask(question);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) inApexRef.current.escape();
    };
    window.addEventListener("message", onMessage);
    window.addEventListener("keydown", onKeyDown);
    // Neither message says anything about the visitor, so any page around this one may read it.
    window.parent.postMessage({ type: "blitz:ready" }, "*");
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [historyLoaded]);
  // Another page would replace the chat, and most sites refuse to open in a frame.
  const newTab = embedded ? { target: "_blank", rel: "noopener noreferrer" } : {};

  const onFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading || isProcessingImages) return;
    if (!input.trim() && pendingImages.length === 0) return;

    if (!activeConvId) {
      setActiveConvId(createConversationId());
    }
    skipNextSaveRef.current = false;

    lastSubmittedImagesRef.current = pendingImages;
    const attachments = pendingImages.map(({ name, contentType, url }) => ({
      name,
      contentType,
      url,
    }));

    handleSubmit(e, {
      body: { preferences: prefsBody() },
      experimental_attachments: attachments.length > 0 ? attachments : undefined,
      allowEmptySubmit: attachments.length > 0,
    });
    setPendingImages([]);
    setImageError(null);
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    endRef.current?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
    });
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
              {!embedded && (
                <a
                  href="/"
                  className="text-xs text-zinc-400 underline-offset-2 transition-colors hover:text-zinc-100 hover:underline"
                >
                  Back to Apex
                </a>
              )}
              <span className="hidden items-center gap-1.5 text-xs text-zinc-400 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                Live sports
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-label="Chat history"
              aria-expanded={historyOpen}
              onClick={() => {
                setPrefsOpen(false);
                setHistoryOpen((v) => !v);
              }}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
                historyOpen
                  ? "border-zinc-600 bg-zinc-800 text-zinc-50"
                  : "border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800"
              }`}
            >
              <History className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">History</span>
            </button>

            <button
              type="button"
              aria-label="My teams and preferences"
              aria-expanded={prefsOpen}
              onClick={() => {
                setHistoryOpen(false);
                setPrefsOpen((v) => !v);
              }}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
                prefsOpen
                  ? "border-zinc-600 bg-zinc-800 text-zinc-50"
                  : "border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">My teams</span>
              {hasPrefs && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
              )}
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                aria-label="New chat"
                onClick={startNewChat}
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-800 sm:px-3"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">New chat</span>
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
                      className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-400 focus:border-zinc-500 focus:outline-none"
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
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => addTeam(team.name)}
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
      <main
        className={`mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-8 sm:px-6 ${
          pendingImages.length > 0 || imageError ? "pb-56" : "pb-36"
        }`}
      >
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
              className="mt-10 flex w-full gap-5 overflow-x-auto border-b border-zinc-800 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                  onClick={() => askPrompt(item.prompt)}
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
              const rawToolInvocations = (m.toolInvocations ?? []).filter(
                (inv) => inv.toolName !== JUST_TALK
              );
              // Deduplicate tool badges by toolName (keeping latest state)
              const toolInvocations = Array.from(
                new Map(rawToolInvocations.map((inv) => [inv.toolName, inv])).values()
              );
              const cleanContent = m.content
                ? m.content
                    .replace(/<br\s*\/?>/gi, " · ")
                    .replace(
                      /(?<!\d-)(\b\d{1,3})\s*-\s*(\d{1,3}\b)(?!-\d)/g,
                      "$1\u2060–\u2060$2"
                    )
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
                    {isUser &&
                      Array.isArray(m.experimental_attachments) &&
                      m.experimental_attachments.length > 0 && (
                        <div className="flex flex-wrap justify-end gap-2">
                          {m.experimental_attachments.map((att, idx) =>
                            att.contentType?.startsWith("image/") && att.url ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                key={`${m.id}-img-${idx}`}
                                src={att.url}
                                alt={att.name ?? "Attached sports screenshot"}
                                className="max-h-56 max-w-[280px] rounded-xl border border-zinc-800 bg-[#121215] object-contain"
                              />
                            ) : (
                              <span
                                key={`${m.id}-chip-${idx}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300"
                              >
                                <ImageIcon
                                  className="h-3.5 w-3.5 text-zinc-400"
                                  strokeWidth={1.75}
                                />
                                {att.name || "Screenshot (not saved locally)"}
                              </span>
                            )
                          )}
                        </div>
                      )}

                    {!isUser &&
                      !m.content &&
                      !isLoading &&
                      (m.toolInvocations?.length ?? 0) > 0 && (
                        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-sm text-zinc-400">
                          {toolInvocations.length > 0
                            ? "Pulled the live data, then hit a brief rate limit writing the summary. Try sending that again in a few seconds."
                            : "Couldn't finish that answer. Try sending it again in a few seconds."}
                        </div>
                      )}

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
                              a: ({ href, children }) => (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="underline underline-offset-2 hover:text-zinc-50"
                                >
                                  {children}
                                </a>
                              ),
                              img: () => null,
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
              <div role="alert" className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-red-400">
                  <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
                </div>
                <div className="max-w-[85%] rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-red-300">
                  {formatChatError(error.message)}
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </main>

      {/* Slide-over History Drawer */}
      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        conversations={conversations}
        activeId={activeConvId}
        onSelect={selectConversation}
        onNewChat={startNewChat}
        onDelete={handleDeleteConversation}
        onClearAll={handleClearAllConversations}
      />

      {/* Solid Flat Input Dock (outer 20px, padding 8px -> inner 12px) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-800 bg-[#0a0a0b] py-4">
        <form
          onSubmit={onFormSubmit}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setIsDragging(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const files = extractImageFiles(e.dataTransfer.files);
            if (files.length > 0) void addImageFiles(files);
          }}
          className="mx-auto max-w-3xl px-4 sm:px-6"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            multiple
            className="hidden"
            onChange={(e) => {
              const files = extractImageFiles(e.target.files);
              if (files.length > 0) void addImageFiles(files);
              e.target.value = "";
            }}
          />

          <div
            className={`rounded-[20px] border transition-colors focus-within:border-zinc-500 ${
              isDragging
                ? "border-dashed border-zinc-500 bg-[#121215]"
                : "border-zinc-700 bg-zinc-900"
            }`}
          >
            <div className="px-2 pt-2 empty:hidden">
              <ImageAttachmentBar
                images={pendingImages}
                onRemove={(id) =>
                  setPendingImages((prev) => prev.filter((img) => img.id !== id))
                }
                isProcessing={isProcessingImages}
                error={imageError}
                onDismissError={() => setImageError(null)}
              />
            </div>

            <div className="flex items-center gap-2 p-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={
                  isLoading ||
                  isProcessingImages ||
                  pendingImages.length >= MAX_IMAGE_COUNT
                }
                aria-label="Attach screenshot or image"
                title="Attach image (PNG, JPEG, WebP)"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-zinc-800 bg-[#0a0a0b] text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100 disabled:opacity-35"
              >
                <ImagePlus className="h-4 w-4" strokeWidth={1.75} />
              </button>

              <input
                aria-label="Ask Blitz a sports question"
                value={input}
                onChange={handleInputChange}
                onPaste={(e) => {
                  const files = extractImageFiles(e.clipboardData.files);
                  const itemFiles: File[] = [];
                  if (files.length === 0 && e.clipboardData.items) {
                    for (const item of Array.from(e.clipboardData.items)) {
                      if (item.kind === "file") {
                        const f = item.getAsFile();
                        if (f) itemFiles.push(f);
                      }
                    }
                  }
                  const picked =
                    files.length > 0 ? files : extractImageFiles(itemFiles);
                  if (picked.length > 0) {
                    e.preventDefault();
                    void addImageFiles(picked);
                  }
                }}
                placeholder={
                  pendingImages.length > 0
                    ? "Ask Blitz about this image (or just hit send)..."
                    : activeLeague === "ALL"
                    ? "Ask Blitz about scores, injuries, trades, or matchups..."
                    : `Ask Blitz about ${activeLeague}...`
                }
                className="min-w-0 flex-1 bg-transparent px-1 py-1.5 text-base text-zinc-100 placeholder-zinc-400 focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                disabled={
                  isLoading ||
                  isProcessingImages ||
                  (!input.trim() && pendingImages.length === 0)
                }
                aria-label="Send message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#22c55e] text-[#0a0a0b] transition-opacity hover:opacity-90 disabled:opacity-30"
              >
                <ArrowUp className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <p className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center text-[11px] text-zinc-400">
            <span>AI can make mistakes · Not affiliated with ESPN</span>
            <span aria-hidden="true">·</span>
            <Link href="/privacy" {...newTab} className="underline-offset-2 hover:text-zinc-200 hover:underline">
              Privacy
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms" {...newTab} className="underline-offset-2 hover:text-zinc-200 hover:underline">
              Terms
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
