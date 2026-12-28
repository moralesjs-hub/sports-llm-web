import { createOpenAI } from "@ai-sdk/openai";
import { streamText, tool } from "ai";
import { z } from "zod";
import {
  getLiveScores,
  getSportsNews,
  getStandings,
  getTeamInfo,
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

Rules & live data:
- Always call get_live_scores for live scores, today's games, schedules, or final results.
- Always call get_sports_news for recent trades, injuries, headlines, or breaking news.
- Always call get_standings for standings, records, division leaders, or playoff picture questions.
- Always call get_team_info when the user asks about a specific team's record, next game, or latest team news.
- Never guess or make up live scores or stats. If a tool doesn't have it, be honest about it.
- Format scores clearly so they're easy to scan.`;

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
  const { messages } = await req.json();

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });

  const modelId = process.env.AI_MODEL || "openai/gpt-4o-mini";
  const result = streamText({
    model: gateway(
      process.env.AI_GATEWAY_API_KEY ? modelId : modelId.replace(/^openai\//, "")
    ),
    system: `${SYSTEM_PROMPT}\n\nToday's date is ${today} (ET).`,
    messages,
    temperature: 0.7,
    maxSteps: 4,
    tools: {
      get_live_scores: tool({
        description:
          "Fetch live scores, game statuses, and schedules from ESPN for a sports league.",
        parameters: z.object({
          league: leagueSchema.describe("The sports league to fetch scores for."),
        }),
        execute: async ({ league }) => {
          const games = await getLiveScores(league);
          return { league, games };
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
    },
  });

  return result.toDataStreamResponse();
}
