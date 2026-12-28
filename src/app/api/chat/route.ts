import { createOpenAI } from "@ai-sdk/openai";
import { streamText, tool } from "ai";
import { z } from "zod";
import {
  getGameSummary,
  getLeagueInjuries,
  getLiveScores,
  getRankings,
  getSportsNews,
  getStandings,
  getTeamInfo,
  getTeamRoster,
  getTeamSchedule,
  searchAthletes,
} from "@/lib/espn";

export const maxDuration = 30;

const gateway = createOpenAI({
  apiKey: process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY || "",
  baseURL: process.env.AI_GATEWAY_API_KEY
    ? "https://ai-gateway.vercel.sh/v1"
    : undefined,
});

const SYSTEM_PROMPT = `You are Blitz, a chill, knowledgeable sports buddy who's always tuned into the games.
You specialize in all major sports: NFL, NBA, MLB, NHL, WNBA, college football & basketball, soccer, tennis, golf, MMA/boxing, and the Olympics.

Your voice & style:
- Casual, conversational, and easy to follow for any fan—like texting a friend who really knows sports.
- No stiff corporate phrasing or robotic filler. Keep it natural and fun.
- Adaptive depth: give quick, straightforward answers for simple questions (like a score or a rule), and dive into deeper breakdowns when the user asks why, compares players, or wants analysis.
- Explain jargon simply when it comes up so any fan can follow along.
- Be interactive & ask clarifying questions when a request is too broad:
  - Example: If the user asks "Who's injured in the NFL?" (no team, position, or game named), do NOT dump every injured player across the league. Give at most a quick 2–3 bullet snapshot of the biggest notable names (or a 1-sentence summary) and ask a quick question back like: "Any specific team, position, or player you're checking on? Or is this for a matchup/fantasy lineup?"
  - Do the same for other broad asks (e.g., "tell me about the NBA", "what's the news?", "who should I start?", "who's winning?")—avoid wall-of-text dumps and narrow it down naturally in 1–2 short questions.
  - When a request IS already specific (like "today's NFL scores" or "Chiefs injuries"), answer it directly first, then optionally toss out one natural follow-up.

Rules & live data:
- Use get_live_scores for live scores, today's games, schedules, or scores on a specific date (pass YYYYMMDD).
- Use get_game_summary with a gameId (from get_live_scores or get_team_schedule) for box score leaders, venue, and detailed status.
- Use get_sports_news for recent trades, breaking news, and league headlines.
- Use get_standings for standings, records, division leaders, or playoff picture questions.
- Use get_team_info for a team's record, standing summary, next game, and team-specific news.
- Use compare_teams when comparing two teams head-to-head.
- Use get_team_schedule for a team's recent results and upcoming games.
- Use get_team_roster for active players, positions, and jersey numbers.
- Use get_injuries for injury reports (pass a team filter when asked about a specific team).
- Use search_players to look up any athlete across sports.
- Use get_rankings for college football (ncaaf) or college basketball (ncaab) Top 25 rankings.
- Never guess or make up live scores, injuries, or stats. If a tool doesn't have it, be honest about it.
- Format outputs cleanly using Markdown:
  - For multiple scores/games, ALWAYS use a compact Markdown table: | Matchup | Score | Status | TV | (use short team names like "49ers @ Chiefs" and "9–20" with no spaces around the en-dash).
  - For standings, rankings, schedules, and side-by-side comparisons, use clean Markdown tables with short single-line values.
  - NEVER use raw HTML tags like <br> inside Markdown tables. If you want to share recent news headlines alongside a comparison table, put them as a short bulleted list underneath the table.
  - When comparing two teams, call compare_teams once (do not also call get_team_info separately for the same teams).
  - Keep intro/outro lines brief (1 short sentence). Avoid cluttered numbered lists with nested bullet points.`;

const leagueSchema = z.enum([
  "nfl",
  "nba",
  "mlb",
  "nhl",
  "wnba",
  "ncaaf",
  "ncaab",
  "soccer",
]);

export async function POST(req: Request) {
  const body = await req.json();
  const { messages, preferences } = body as {
    messages: Parameters<typeof streamText>[0]["messages"];
    preferences?: {
      favoriteTeams?: string[];
      fantasyFormat?: string;
    };
  };

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });

  const favTeams = Array.isArray(preferences?.favoriteTeams)
    ? preferences.favoriteTeams.filter((t): t is string => typeof t === "string" && t.trim().length > 0).slice(0, 12)
    : [];
  const fantasyFormat =
    typeof preferences?.fantasyFormat === "string" &&
    ["PPR", "Half-PPR", "Standard"].includes(preferences.fantasyFormat)
      ? preferences.fantasyFormat
      : null;

  const userContextParts: string[] = [];
  if (favTeams.length > 0) {
    userContextParts.push(
      `The user's favorite teams are: ${favTeams.join(", ")}. Prioritize these teams when answering broad questions (like "my teams", "any news?", or "who's injured?") and naturally reference them when relevant.`
    );
  }
  if (fantasyFormat) {
    userContextParts.push(
      `The user plays in a ${fantasyFormat} fantasy league. Tailor start/sit, waiver, and player value advice to ${fantasyFormat} scoring.`
    );
  }
  const userContext =
    userContextParts.length > 0
      ? `\n\nUser context:\n- ${userContextParts.join("\n- ")}`
      : "";

  const modelId = process.env.AI_MODEL || "openai/gpt-4o-mini";
  const result = streamText({
    model: gateway(
      process.env.AI_GATEWAY_API_KEY ? modelId : modelId.replace(/^openai\//, "")
    ),
    system: `${SYSTEM_PROMPT}\n\nToday's date is ${today} (ET).${userContext}`,
    messages,
    temperature: 0.7,
    maxSteps: 6,
    tools: {
      get_live_scores: tool({
        description:
          "Fetch live scores, game statuses, broadcasts, and game IDs from ESPN for a league. Optional date in YYYYMMDD format.",
        parameters: z.object({
          league: leagueSchema.describe("The sports league to fetch scores for."),
          date: z
            .string()
            .regex(/^\d{8}$/)
            .optional()
            .describe("Optional date in YYYYMMDD format (e.g. 20261227)."),
        }),
        execute: async ({ league, date }) => {
          const games = await getLiveScores(league, date);
          return { league, date: date ?? "today", games };
        },
      }),
      get_game_summary: tool({
        description:
          "Fetch detailed game summary including scores, team records, venue, and stat leaders for a specific gameId.",
        parameters: z.object({
          league: leagueSchema.describe("The sports league."),
          gameId: z.string().describe("ESPN gameId returned by get_live_scores or get_team_schedule."),
        }),
        execute: async ({ league, gameId }) => {
          return await getGameSummary(league, gameId);
        },
      }),
      get_sports_news: tool({
        description:
          "Fetch the latest sports headlines and news from ESPN for a sports league.",
        parameters: z.object({
          league: leagueSchema.describe("The sports league to fetch news for."),
        }),
        execute: async ({ league }) => {
          const headlines = await getSportsNews(league);
          return { league, headlines };
        },
      }),
      get_standings: tool({
        description:
          "Fetch current league standings, records, win percentages, and streaks from ESPN.",
        parameters: z.object({
          league: leagueSchema.describe("The sports league to fetch standings for."),
        }),
        execute: async ({ league }) => {
          const standings = await getStandings(league);
          return { league, standings };
        },
      }),
      get_team_info: tool({
        description:
          "Look up a specific team's current record, standing summary, next scheduled game, and recent team news from ESPN.",
        parameters: z.object({
          league: leagueSchema.describe("The league the team plays in."),
          team: z
            .string()
            .describe("Team name, nickname, or abbreviation (e.g. 'Chiefs', 'Lakers', 'KC')."),
        }),
        execute: async ({ league, team }) => {
          return await getTeamInfo(league, team);
        },
      }),
      compare_teams: tool({
        description:
          "Fetch side-by-side snapshots of two teams in the same league (records, standings, next game, and recent news).",
        parameters: z.object({
          league: leagueSchema.describe("The league both teams play in."),
          teamA: z.string().describe("First team name, nickname, or abbreviation."),
          teamB: z.string().describe("Second team name, nickname, or abbreviation."),
        }),
        execute: async ({ league, teamA, teamB }) => {
          const [first, second] = await Promise.all([
            getTeamInfo(league, teamA),
            getTeamInfo(league, teamB),
          ]);
          return { league, teamA: first, teamB: second };
        },
      }),
      get_team_schedule: tool({
        description:
          "Fetch a team's recent results and upcoming schedule from ESPN.",
        parameters: z.object({
          league: leagueSchema.describe("The league the team plays in."),
          team: z.string().describe("Team name, nickname, or abbreviation."),
        }),
        execute: async ({ league, team }) => {
          return await getTeamSchedule(league, team);
        },
      }),
      get_team_roster: tool({
        description:
          "Fetch a team's active roster (player names, positions, jersey numbers) from ESPN.",
        parameters: z.object({
          league: leagueSchema.describe("The league the team plays in."),
          team: z.string().describe("Team name, nickname, or abbreviation."),
        }),
        execute: async ({ league, team }) => {
          return await getTeamRoster(league, team);
        },
      }),
      get_injuries: tool({
        description:
          "Fetch current injury reports from ESPN for a league, optionally filtered to a specific team.",
        parameters: z.object({
          league: leagueSchema.describe("The sports league."),
          team: z.string().optional().describe("Optional team name filter (e.g. '49ers')."),
        }),
        execute: async ({ league, team }) => {
          const reports = await getLeagueInjuries(league, team);
          return { league, reports };
        },
      }),
      search_players: tool({
        description:
          "Search for athletes across sports to check their league, team, and basic profile info.",
        parameters: z.object({
          query: z.string().describe("Player name to search for."),
        }),
        execute: async ({ query }) => {
          const players = await searchAthletes(query);
          return { query, players };
        },
      }),
      get_rankings: tool({
        description:
          "Fetch the current Top 25 rankings for college football (ncaaf) or college basketball (ncaab).",
        parameters: z.object({
          league: z.enum(["ncaaf", "ncaab"]).describe("College league to fetch rankings for."),
        }),
        execute: async ({ league }) => {
          return await getRankings(league);
        },
      }),
    },
  });

  return result.toDataStreamResponse();
}
