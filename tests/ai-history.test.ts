import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildConversationTitle,
  buildMessagePreview,
  formatHistoryTimestamp,
  isValidUuid
} from "../src/lib/ai/history.ts";

describe("AI Tutor Saved History helpers", () => {
  it("validates UUID strings strictly", () => {
    assert.equal(isValidUuid("ee52353b-46a8-4421-8487-24e08c23aed2"), true);
    assert.equal(isValidUuid("not-a-uuid"), false);
    assert.equal(isValidUuid(""), false);
    assert.equal(isValidUuid(null), false);
    assert.equal(isValidUuid(undefined), false);
  });

  it("builds deterministic titles without calling Gemini", () => {
    assert.equal(buildConversationTitle("   What does resilient mean?   ", "tutor"), "What does resilient mean?");
    assert.equal(
      buildConversationTitle("Please explain the complete grammatical difference between affect, effect, and their usage in academic writing", "tutor").length <= 60,
      true
    );
    assert.equal(
      buildConversationTitle("Hello", "conversation", "Job interviews"),
      "Practice: Job interviews"
    );
    assert.equal(buildConversationTitle("   ", "tutor"), "New Conversation");
  });

  it("strips Markdown noise for clean one-line previews", () => {
    const preview = buildMessagePreview("### **Affect** vs *Effect*\n\nUse `affect` as a verb.");
    assert.equal(preview.includes("#"), false);
    assert.equal(preview.includes("**"), false);
    assert.equal(preview.includes("`"), false);
    assert.equal(preview, "Affect vs Effect Use affect as a verb.");
  });

  it("formats relative timestamps cleanly", () => {
    assert.equal(formatHistoryTimestamp(new Date().toISOString()), "Just now");
    assert.equal(formatHistoryTimestamp(new Date(Date.now() - 5 * 60_000).toISOString()), "5m ago");
    assert.equal(formatHistoryTimestamp(new Date(Date.now() - 3 * 3600_000).toISOString()), "3h ago");
    assert.equal(formatHistoryTimestamp("invalid-date"), "");
  });
});
