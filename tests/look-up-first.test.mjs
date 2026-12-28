import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { simulateReadableStream, streamText, tool, wrapLanguageModel } from "ai";
import { MockLanguageModelV1 } from "ai/test";
import { z } from "zod";
import { lookUpFirst } from "../src/lib/look-up-first.ts";

const usage = { promptTokens: 1, completionTokens: 1 };
const call = [
  { type: "tool-call", toolCallType: "function", toolCallId: "1", toolName: "get_injuries", args: "{}" },
  { type: "finish", finishReason: "tool-calls", usage },
];
const answer = [
  { type: "text-delta", textDelta: "Nobody is out." },
  { type: "finish", finishReason: "stop", usage },
];

async function ask(messages, tools) {
  const choices = [];
  const model = new MockLanguageModelV1({
    doStream: async ({ mode, prompt }) => {
      choices.push(mode.toolChoice?.type);
      const chunks = tools && prompt.at(-1).role === "user" ? call : answer;
      return { stream: simulateReadableStream({ chunks }), rawCall: { rawPrompt: null, rawSettings: {} } };
    },
  });
  const result = streamText({ model: wrapLanguageModel({ model, middleware: lookUpFirst }), messages, tools, maxSteps: 3 });
  let text = "";
  for await (const part of result.textStream) text += part;
  return { text, choices };
}

const tools = { get_injuries: tool({ parameters: z.object({}), execute: async () => ({ reports: [] }) }) };

describe("looking up before answering", () => {
  it("makes the first step pick a tool, and leaves the next one free to answer", async () => {
    const { text, choices } = await ask([{ role: "user", content: "Who is hurt?" }], tools);
    assert.equal(text, "Nobody is out.");
    assert.deepEqual(choices, ["required", "auto"]);
  });

  it("does the same for a later question in the chat", async () => {
    const { choices } = await ask(
      [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hey!" },
        { role: "user", content: "Who is hurt?" },
      ],
      tools
    );
    assert.deepEqual(choices, ["required", "auto"]);
  });

  it("asks for nothing when there are no tools", async () => {
    const { choices } = await ask([{ role: "user", content: "Hi" }]);
    assert.deepEqual(choices, [undefined]);
  });
});
