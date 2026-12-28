import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { APEX_URL, askApex, questionFromApex } from "../src/lib/apex.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("questions from the Apex page", () => {
  const parent = {};
  const data = { type: "blitz:ask", text: "  Who won?  " };

  it("takes them from Apex only", () => {
    assert.equal(questionFromApex({ origin: APEX_URL, source: parent, data }, parent), "Who won?");
    assert.equal(questionFromApex({ origin: "https://evil.example", source: parent, data }, parent), null);
    assert.equal(questionFromApex({ origin: APEX_URL, source: {}, data }, parent), null);
  });

  it("ignores anything that isn't a question", () => {
    for (const other of [null, "x", {}, { type: "blitz:ask" }, { type: "blitz:ask", text: " " }, { type: "x", text: "hi" }]) {
      assert.equal(questionFromApex({ origin: APEX_URL, source: parent, data: other }, parent), null);
    }
  });
});

describe("lookups at Apex", () => {
  it("sends the arguments and the scoring, and returns the result", async () => {
    let sent;
    globalThis.fetch = async (url, init) => {
      sent = { url, body: JSON.parse(init.body) };
      return Response.json({ result: { week: 16 } });
    };
    assert.deepEqual(await askApex("get_fantasy_outlook", { players: ["A"] }, "Half-PPR"), { week: 16 });
    assert.deepEqual(sent, {
      url: `${APEX_URL}/api/blitz/lookup`,
      body: { name: "get_fantasy_outlook", arguments: { players: ["A"] }, scoring: "half" },
    });
  });

  it("passes on what Apex says is wrong, and never throws", async () => {
    globalThis.fetch = async () => Response.json({ error: "No player called X." });
    assert.deepEqual(await askApex("query_ngs_metrics", {}), { error: "No player called X." });
    for (const broken of [async () => new Response("no", { status: 503 }), async () => new Response("<html>"), async () => { throw new Error("down"); }]) {
      globalThis.fetch = broken;
      assert.match((await askApex("query_ngs_metrics", {})).error, /can't be reached/);
    }
  });
});
