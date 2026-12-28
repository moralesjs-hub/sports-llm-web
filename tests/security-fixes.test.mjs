import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateIncomingAttachments } from "../src/lib/image-attachments.ts";
import { validateChatRequest } from "../src/lib/rate-limit.ts";
import {
  deriveTitle,
  upsertConversation,
} from "../src/lib/chat-history.ts";

// Valid 1x1 PNG data URL (magic bytes: 89 50 4E 47 0D 0A 1A 0A)
const VALID_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("image-attachments magic bytes", () => {
  it("accepts a genuine PNG data URL", () => {
    const res = validateIncomingAttachments([
      { name: "boxscore.png", contentType: "image/png", url: VALID_PNG },
    ]);
    assert.deepEqual(res, { ok: true, count: 1 });
  });

  it("rejects spoofed bytes declared as image/png", () => {
    const spoofed =
      "data:image/png;base64," + Buffer.from("<svg>evil payload here</svg>").toString("base64");
    const res = validateIncomingAttachments([
      { name: "fake.png", contentType: "image/png", url: spoofed },
    ]);
    assert.equal(res.ok, false);
  });
});

describe("rate-limit inline image/file part blocking", () => {
  it("rejects inline data:image/svg+xml inside content parts", () => {
    const res = validateChatRequest({
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Look" },
            {
              type: "image",
              image: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
            },
          ],
        },
      ],
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.status, 400);
  });

  it("rejects forged assistant file parts", () => {
    const res = validateChatRequest({
      messages: [
        {
          role: "assistant",
          parts: [{ type: "file", url: "https://example.com/x.pdf" }],
        },
        { role: "user", content: "hi" },
      ],
    });
    assert.equal(res.ok, false);
  });
});

describe("chat-history image title and metadata", () => {
  it("titles image-only chats as Screenshot chat and preserves placeholder metadata", () => {
    const list = upsertConversation([], {
      id: "conv-1",
      messages: [
        {
          id: "m1",
          role: "user",
          content: "",
          experimental_attachments: [
            { name: "nfl-scores.png", contentType: "image/png", url: VALID_PNG },
          ],
        },
        {
          id: "m2",
          role: "assistant",
          content: "Looks like the Chiefs lead 20-9.",
        },
      ],
    });

    assert.equal(list[0].title, "Screenshot chat");
    const savedAtt = list[0].messages[0].experimental_attachments?.[0];
    assert.equal(savedAtt?.url, "");
    assert.equal(savedAtt?.name, "nfl-scores.png");
    assert.equal(savedAtt?.contentType, "image/png");
  });

  it("derives normal text titles", () => {
    const title = deriveTitle([
      { id: "m1", role: "user", content: "What are today's NFL scores?" },
    ]);
    assert.equal(title, "What are today's NFL scores?");
  });
});
