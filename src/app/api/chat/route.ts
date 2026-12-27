import { createOpenAI } from "@ai-sdk/openai";
import { streamText, tool } from "ai";
import { z } from "zod";
import { getLiveScores, getSportsNews } from "@/lib/espn";

export const maxDuration = 30;

const gateway = createOpenAI({
  apiKey: process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY || "",
  baseURL: process.env.AI_GATEWAY_API_KEY
    ? "https://ai-gateway.vercel.sh/v1"
    : undefined,
});

const SYSTEM_PROMPT = `You are a live, knowledgeable, and enthusiastic sports analyst AI.
You specialize in all major sports: NFL, NBA, MLB, NHL, WNBA, college football & basketball, soccer, tennis, golf, MMA/boxing, and the Olympics.

Always use the live tools when the user asks about:
- Live scores, today's games, schedules, or final results -> call get_live_scores
- Recent trades, injuries, headlines, or breaking news -> call get_sports_news

Be concise, engaging, and accurate. Format scores clearly.`;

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

  const modelId = process.env.AI_MODEL || "openai/gpt-4o-mini";
  const result = streamText({
    model: gateway(
      process.env.AI_GATEWAY_API_KEY ? modelId : modelId.replace(/^openai\//, "")
    ),
    system: SYSTEM_PROMPT,
    messages,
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
    },
  });

  return result.toDataStreamResponse();
}
