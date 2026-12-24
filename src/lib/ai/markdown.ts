/**
 * Safe, zero-HTML Markdown parser for WordWise AI educational responses.
 *
 * Design principles:
 * - Produces a typed AST rendered strictly as React JSX (NEVER dangerouslySetInnerHTML).
 * - Preserves meaningful formatting (headings, bold, italic, code, lists, blockquotes).
 * - Strips redundant horizontal separators (`---`) and collapses excessive blank lines.
 * - Handles malformed / unclosed Markdown markers gracefully without crashing or eating words.
 * - Leaves structured JSON / quiz payloads completely untouched.
 */

export type InlineNode =
  | { type: "text"; value: string }
  | { type: "bold"; children: InlineNode[] }
  | { type: "italic"; children: InlineNode[] }
  | { type: "code"; value: string };

export type BlockNode =
  | { type: "heading"; level: 1 | 2 | 3 | 4; children: InlineNode[] }
  | { type: "paragraph"; children: InlineNode[] }
  | { type: "unordered-list"; items: InlineNode[][] }
  | { type: "ordered-list"; items: InlineNode[][] }
  | { type: "blockquote"; lines: InlineNode[][] }
  | { type: "code-block"; language: string; content: string }
  | { type: "divider" };

/**
 * Normalizes line endings, trims stray outer dividers, and collapses 3+ blank lines.
 */
export function normalizeAiMarkdown(raw: string): string {
  if (!raw) return "";
  const normalized = raw
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Drop leading/trailing standalone decorative rules (`---`, `***`, `___`)
  const lines = normalized.split("\n");
  while (lines.length > 0 && /^\s*(?:[-*_]\s*){3,}$/.test(lines[0] ?? "")) {
    lines.shift();
  }
  while (lines.length > 0 && /^\s*(?:[-*_]\s*){3,}$/.test(lines[lines.length - 1] ?? "")) {
    lines.pop();
  }
  return lines.join("\n").trim();
}

/**
 * Parses inline formatting (`**bold**`, `__bold__`, `*italic*`, `` `code` ``) safely.
 * Unclosed markers are emitted gracefully as literal plain text.
 */
export function parseInline(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let i = 0;
  let buffer = "";

  const flush = () => {
    if (buffer) {
      nodes.push({ type: "text", value: buffer });
      buffer = "";
    }
  };

  while (i < text.length) {
    const ch = text[i]!;

    // Inline code: `...`
    if (ch === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        nodes.push({ type: "code", value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Bold: **...** or __...__
    if ((ch === "*" && text[i + 1] === "*") || (ch === "_" && text[i + 1] === "_")) {
      const marker = ch + ch;
      const end = text.indexOf(marker, i + 2);
      if (end > i + 2 && text[i + 2] !== " ") {
        flush();
        nodes.push({ type: "bold", children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Italic: *...* (avoid matching standalone bullet or multiply spacing `* foo`)
    if (ch === "*" && text[i + 1] !== " " && text[i + 1] !== "*") {
      const end = text.indexOf("*", i + 1);
      if (end > i + 1 && text[end - 1] !== " ") {
        flush();
        nodes.push({ type: "italic", children: parseInline(text.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }

    // Underscore italic: _..._ only on word boundaries (preserves snake_case!)
    if (
      ch === "_" &&
      text[i + 1] !== " " &&
      text[i + 1] !== "_" &&
      (i === 0 || !/[a-z0-9]/i.test(text[i - 1] ?? ""))
    ) {
      const end = text.indexOf("_", i + 1);
      if (
        end > i + 1 &&
        text[end - 1] !== " " &&
        (end + 1 >= text.length || !/[a-z0-9]/i.test(text[end + 1] ?? ""))
      ) {
        flush();
        nodes.push({ type: "italic", children: parseInline(text.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }

    buffer += ch;
    i += 1;
  }

  flush();
  return nodes;
}

const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*$/;
const DIVIDER_RE = /^\s*(?:[-*_]\s*){3,}$/;
const UL_RE = /^\s*(?:[-*+•])\s+(.*)$/;
const OL_RE = /^\s*\d+[.)]\s+(.*)$/;
const QUOTE_RE = /^\s*>\s?(.*)$/;
const FENCE_RE = /^\s*```(\w*)\s*$/;

/**
 * Parses normalized Markdown into clean block nodes while suppressing consecutive
 * or purely decorative horizontal rules.
 */
export function parseAiMarkdown(raw: string): BlockNode[] {
  const input = normalizeAiMarkdown(raw);
  if (!input) return [];

  const lines = input.split("\n");
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";

    // Skip blank lines
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(FENCE_RE);
    if (fenceMatch) {
      const language = fenceMatch[1] ?? "";
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !FENCE_RE.test(lines[i] ?? "")) {
        buf.push(lines[i] ?? "");
        i += 1;
      }
      i += 1; // skip closing fence if present
      blocks.push({ type: "code-block", language, content: buf.join("\n") });
      continue;
    }

    // Standalone horizontal divider — skip consecutive/redundant rules
    if (DIVIDER_RE.test(line)) {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type !== "divider" && prev.type !== "heading") {
        // Keep a single subtle divider only when a major section follows (trimmed at end)
        blocks.push({ type: "divider" });
      }
      i += 1;
      continue;
    }

    // Heading (# .. ###### clamped cleanly to h1..h4)
    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      // Remove any divider right before a heading — spacing alone creates cleaner hierarchy!
      if (blocks[blocks.length - 1]?.type === "divider") {
        blocks.pop();
      }
      const level = Math.min(4, Math.max(1, headingMatch[1]!.length)) as 1 | 2 | 3 | 4;
      blocks.push({ type: "heading", level, children: parseInline(headingMatch[2]!) });
      i += 1;
      continue;
    }

    // Blockquote
    if (QUOTE_RE.test(line)) {
      const qLines: InlineNode[][] = [];
      while (i < lines.length && QUOTE_RE.test(lines[i] ?? "")) {
        const m = (lines[i] ?? "").match(QUOTE_RE);
        if (m && m[1]?.trim()) {
          qLines.push(parseInline(m[1]));
        }
        i += 1;
      }
      if (qLines.length > 0) blocks.push({ type: "blockquote", lines: qLines });
      continue;
    }

    // Unordered list
    if (UL_RE.test(line)) {
      const items: InlineNode[][] = [];
      while (i < lines.length && UL_RE.test(lines[i] ?? "")) {
        const m = (lines[i] ?? "").match(UL_RE);
        if (m) items.push(parseInline(m[1]!));
        i += 1;
      }
      blocks.push({ type: "unordered-list", items });
      continue;
    }

    // Ordered list
    if (OL_RE.test(line)) {
      const items: InlineNode[][] = [];
      while (i < lines.length && OL_RE.test(lines[i] ?? "")) {
        const m = (lines[i] ?? "").match(OL_RE);
        if (m) items.push(parseInline(m[1]!));
        i += 1;
      }
      blocks.push({ type: "ordered-list", items });
      continue;
    }

    // Paragraph (join wrapped continuation lines cleanly)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i] ?? "";
      if (
        !cur.trim() ||
        HEADING_RE.test(cur) ||
        DIVIDER_RE.test(cur) ||
        UL_RE.test(cur) ||
        OL_RE.test(cur) ||
        QUOTE_RE.test(cur) ||
        FENCE_RE.test(cur)
      ) {
        break;
      }
      paraLines.push(cur.trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", children: parseInline(paraLines.join(" ")) });
    }
  }

  // Never end with a trailing divider
  while (blocks[blocks.length - 1]?.type === "divider") {
    blocks.pop();
  }

  return blocks;
}
