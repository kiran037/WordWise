import assert from "node:assert/strict";
import test from "node:test";
import { normalizeAiMarkdown, parseAiMarkdown, parseInline } from "../src/lib/ai/markdown.ts";

test("parseAiMarkdown parses headings with bold emphasis cleanly", () => {
  const blocks = parseAiMarkdown("### 1. **Affect** = usually a **Verb** (an action)");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]?.type, "heading");
  if (blocks[0]?.type === "heading") {
    assert.equal(blocks[0].level, 3);
    assert.equal(blocks[0].children.some((n) => n.type === "bold"), true);
  }
});

test("normalizeAiMarkdown strips outer rules and collapses excess blank lines", () => {
  const out = normalizeAiMarkdown("---\n\nHello\n\n\n\nWorld\n\n---\n");
  assert.equal(out, "Hello\n\nWorld");
});

test("parseAiMarkdown skips redundant dividers before headings and consecutive rules", () => {
  const md = "Intro paragraph\n\n---\n\n---\n\n### Next Section\n\n- First item\n- Second item";
  const blocks = parseAiMarkdown(md);
  assert.deepEqual(
    blocks.map((b) => b.type),
    ["paragraph", "heading", "unordered-list"]
  );
});

test("parseAiMarkdown parses ordered lists, blockquotes, and code blocks", () => {
  const md = [
    "1. **One** step",
    "2. *Two* steps",
    "",
    "> Example: She delivered an eloquent speech.",
    "",
    "```text",
    "affect (verb) -> effect (noun)",
    "```"
  ].join("\n");
  const blocks = parseAiMarkdown(md);
  assert.deepEqual(
    blocks.map((b) => b.type),
    ["ordered-list", "blockquote", "code-block"]
  );
});

test("parseInline preserves snake_case and handles malformed unclosed markers safely", () => {
  const nodes = parseInline("Keep user_role_id intact and **unclosed bold *loose");
  assert.equal(nodes.length, 1);
  assert.equal(nodes[0]?.type, "text");
  if (nodes[0]?.type === "text") {
    assert.equal(nodes[0].value, "Keep user_role_id intact and **unclosed bold *loose");
  }
});

test("parseAiMarkdown treats HTML script tags strictly as literal text", () => {
  const blocks = parseAiMarkdown("<script>alert(1)</script>");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]?.type, "paragraph");
  if (blocks[0]?.type === "paragraph") {
    assert.deepEqual(blocks[0].children, [{ type: "text", value: "<script>alert(1)</script>" }]);
  }
});

test("parseAiMarkdown returns empty array for blank input", () => {
  assert.deepEqual(parseAiMarkdown("   \n\n---\n  "), []);
});
