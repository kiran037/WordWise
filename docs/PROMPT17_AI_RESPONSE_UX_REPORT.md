# WordWise — Prompt 17 AI Response Formatting & Animation UX Report

## 1. Root Cause of Raw Markdown Formatting Artifacts
- In [src/features/ai/ai-chat-client.tsx](../src/features/ai/ai-chat-client.tsx), Gemini responses were previously rendered directly inside `<p className="... whitespace-pre-wrap">{m.content}</p>`.
- As a result, heading hashes (`###`), bold/italic markers (`**text**`, `*text*`), horizontal separators (`---`), and excess blank lines appeared verbatim like raw chatbot output.
- Loading states across all AI features previously used generic `<Loader2 className="animate-spin" />` spinners, and completed responses popped in abruptly as a single block.

## 2. Files Created & Modified
- **Created:**
  - [src/lib/ai/markdown.ts](../src/lib/ai/markdown.ts) — pure, zero-HTML Markdown normalizer & typed AST parser (`normalizeAiMarkdown`, `parseInline`, `parseAiMarkdown`).
  - [src/components/shared/ai-response.tsx](../src/components/shared/ai-response.tsx) — centralized `<AiResponse />` educational lesson renderer and `<AiThinkingIndicator />` animated status component.
  - [tests/ai-markdown.test.ts](../tests/ai-markdown.test.ts) — 7 unit tests covering headings, bold/italic, `snake_case`, code blocks, lists, blockquotes, redundant separators, malformed unclosed markers, blank input, and HTML literal safety.
- **Modified:**
  - [src/features/ai/ai-chat-client.tsx](../src/features/ai/ai-chat-client.tsx) — renders assistant replies with `<AiResponse animate={Boolean(m.isNew)} />`, shows `<AiThinkingIndicator />` during sends & summaries, adds **Retry** button on failed requests, guards overlapping sends.
  - [src/features/ai/ai-word-explainer.tsx](../src/features/ai/ai-word-explainer.tsx) — `<AiThinkingIndicator />` for explanation & sentence check, `AnimatePresence` smooth card reveal, Retry button on error, calm Apple surface tokens.
  - [src/features/ai/ai-insights-card.tsx](../src/features/ai/ai-insights-card.tsx) — `<AiThinkingIndicator compact />`, smooth `AnimatePresence` reveal, Retry button on error, calm surface tokens.
  - [src/features/ai/ai-tools-client.tsx](../src/features/ai/ai-tools-client.tsx) — `<AiThinkingIndicator />` across Writing Assistant, Smart Quiz Generator, Sentence Builder, Word Comparison, Word Discovery, and Daily Learning Plan.

## 3. Markdown Parsing & Security Approach
- **Zero `dangerouslySetInnerHTML`** — parses directly into typed AST nodes (`heading`, `paragraph`, `unordered-list`, `ordered-list`, `blockquote`, `code-block`, `divider`) and inline nodes (`text`, `bold`, `italic`, `code`), rendered purely as React JSX.
- Literal `<script>` or HTML tags stay harmless text nodes (verified by unit test).
- Redundant leading/trailing/consecutive `---` rules and rules immediately preceding headings are omitted cleanly; 3+ blank lines collapse to a single paragraph gap.
- Unclosed markers (`**bold`, `*italic`) emit cleanly as literal text without crashing or losing words; `snake_case` identifiers stay intact.
- Structured JSON responses (Word Explainer, Writing Assistant, Smart Quiz, Insights, Sentence Builder, Word Comparison, Word Discovery, Daily Plan) and Zod validation remain completely untouched.

## 4. AI Thinking Indicator & Response Reveal
- `<AiThinkingIndicator />` cycles through 6 clear user-facing statuses (`"Thinking..."`, `"Understanding your question..."`, `"Analyzing the context..."`, `"Preparing your explanation..."`, `"Organizing examples..."`, `"Almost ready..."`) with a pulsing cobalt orb, 3-dot wave, fade/slide text swap, and indeterminate shimmer progress line (no fake percentage, no fake internal reasoning).
- Accessible `role="status"` and `aria-live="polite"`.
- `<AiResponse animate={true} />` fades each block in cleanly with subtle staggered vertical lift (`duration: 0.28s`, capped `delay <= 0.36s`), honoring global `<MotionConfig reducedMotion="user">`.
- Historical messages render immediately (`animate={false}`) so switching conversations feels instantaneous.

## 5. Verification Results
- `grep dangerouslySetInnerHTML src/`: **`0` usages** (comment mentions only).
- `npm run typecheck`: **`PASS`** (0 errors — Next.js + `apps/api`).
- `npm run lint`: **`PASS`** (0 errors, 0 warnings).
- `npm test`: **`PASS`** (**`17/17` unit tests** — including `7/7` new Markdown parser tests).
- `npm run test:api`: **`PASS`** (**`12/12`** API + Drizzle tests).
- `npm run build`: **`PASS`** (`49` Next.js routes + `apps/api` `tsc` clean).

## 6. Limitations
- Live authenticated browser interaction on `/ai/tutor` with a fresh Gemini reply requires signing in with your local account while both `npm run dev:api` and `npm run dev:web` are running; no user credentials were requested or stored in chat.
- Respect Google Gemini Free Tier `5 requests/minute` quota on `gemini-3.8-flash`.
