import type { LanguageModelV1Middleware } from "ai";

export const JUST_TALK = "just_talk";
export const JUST_TALK_NOTE =
  "Go ahead. Don't state anything current about a player, team or game, because nothing was looked up.";

/**
 * Left free, small models make up injuries and scores instead of looking them up. So the first step
 * after a question has to pick a tool, and just_talk is the one for answers that need no lookup.
 */
export const lookUpFirst: LanguageModelV1Middleware = {
  transformParams: async ({ params }) => {
    const { mode, prompt } = params;
    if (mode.type !== "regular" || !mode.tools?.length || prompt.at(-1)?.role !== "user") {
      return params;
    }
    return { ...params, mode: { ...mode, toolChoice: { type: "required" } } };
  },
};
