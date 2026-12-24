"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Sparkles } from "lucide-react";
import { AiThinkingIndicator } from "@/components/shared/ai-response";
import { Button } from "@/components/ui/button";
import { Badge, Card, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import {
  analyzeWritingAction,
  compareWordsAction,
  discoverWordsAction,
  generateDailyPlanAction,
  generateSentenceBuilderAction,
  generateSmartQuizAction,
  saveAiPreferencesAction,
  saveDiscoveredWordDraftAction,
  submitWordReviewAction,
  toggleDailyTaskAction
} from "@/app/actions/ai";
import { LEARNING_LEVELS, WRITING_MODES, type LearningLevel } from "@/lib/ai/schemas";

export function WritingAssistantClient() {
  const [text, setText] = React.useState("");
  const [mode, setMode] = React.useState<string>(WRITING_MODES[0]);
  const [level, setLevel] = React.useState<LearningLevel>("Intermediate");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{
    originalText: string;
    correctedText: string;
    mistakes: Array<{ original: string; correction: string; reason: string }>;
    grammarFeedback: string;
    vocabularySuggestions: Array<{ current: string; suggested: string; reason: string }>;
    improvementTips: string[];
    preservedMeaningNote: string;
  } | null>(null);

  async function onAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await analyzeWritingAction({ text, mode, level });
    setLoading(false);
    if (!res.ok) setError(res.error ?? "Analysis failed.");
    else setResult(res.data as typeof result);
  }

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <form onSubmit={onAnalyze} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wr-mode">Writing Mode</Label>
              <Select id="wr-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                {WRITING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wr-level">Proficiency Level</Label>
              <Select id="wr-level" value={level} onChange={(e) => setLevel(e.target.value as LearningLevel)}>
                {LEARNING_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wr-text">Your English Text</Label>
            <Textarea
              id="wr-text"
              className="min-h-36"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste a sentence or paragraph to check grammar, clarity, vocabulary, and tone..."
              required
            />
          </div>
          {error ? <p className="text-xs font-semibold text-destructive">{error}</p> : null}
          <Button type="submit" disabled={loading || !text.trim()}>
            <Sparkles className="h-4 w-4" />
            {loading ? "Analyzing..." : "Analyze & Improve"}
          </Button>
        </form>
      </Card>
      {loading ? <AiThinkingIndicator /> : null}

      {result ? (
        <div className="space-y-4">
          <Card className="border-emerald-200 p-6 dark:border-emerald-500/30">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Corrected Version</h2>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigator.clipboard?.writeText(result.correctedText)}
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </Button>
            </div>
            <p className="mt-3 rounded-xl bg-muted p-4 text-sm leading-relaxed">
              {result.correctedText}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">{result.grammarFeedback}</p>
            <p className="mt-1 text-xs italic text-muted-foreground">{result.preservedMeaningNote}</p>
          </Card>

          {result.mistakes.length > 0 ? (
            <Card className="p-6">
              <h3 className="text-sm font-bold">Mistakes Explained</h3>
              <div className="mt-3 space-y-2 text-xs">
                {result.mistakes.map((m, i) => (
                  <div key={i} className="rounded-lg border p-3">
                    <span className="line-through text-destructive">{m.original}</span>
                    <span className="mx-2 font-bold">→</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {m.correction}
                    </span>
                    <p className="mt-1 text-muted-foreground">{m.reason}</p>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {result.vocabularySuggestions.length > 0 ? (
            <Card className="p-6">
              <h3 className="text-sm font-bold">Vocabulary Enhancements</h3>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                {result.vocabularySuggestions.map((v, i) => (
                  <div key={i} className="rounded-lg border p-3">
                    <p>
                      <strong>{v.current}</strong> →{" "}
                      <span className="font-bold text-primary">{v.suggested}</span>
                    </p>
                    <p className="mt-1 text-muted-foreground">{v.reason}</p>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function SmartQuizGeneratorClient({
  categories
}: {
  categories: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [focus, setFocus] = React.useState("general");
  const [categoryId, setCategoryId] = React.useState("");
  const [topic, setTopic] = React.useState("");
  const [difficulty, setDifficulty] = React.useState("Mixed");
  const [questionCount, setQuestionCount] = React.useState(5);
  const [questionType, setQuestionType] = React.useState("mixed");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onGenerate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await generateSmartQuizAction({
      focus,
      categoryId: categoryId || undefined,
      topic: topic || undefined,
      difficulty,
      questionCount,
      questionType
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "Failed to generate AI quiz.");
      return;
    }
    router.push(`/quiz/${res.data.attemptId}`);
  }

  return (
    <Card className="p-6">
      <form onSubmit={onGenerate} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="sq-focus">Personalization Focus</Label>
            <Select id="sq-focus" value={focus} onChange={(e) => setFocus(e.target.value)}>
              <option value="general">General / Topic</option>
              <option value="learned">My Learned Words</option>
              <option value="bookmarked">My Bookmarked Words</option>
              <option value="incorrect">Previously Incorrect Words</option>
              <option value="recent">Recently Studied</option>
              <option value="custom">Custom Topic</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sq-cat">Category</Label>
            <Select id="sq-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Any Category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sq-diff">Difficulty</Label>
            <Select id="sq-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="Mixed">Mixed</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sq-type">Question Format</Label>
            <Select id="sq-type" value={questionType} onChange={(e) => setQuestionType(e.target.value)}>
              <option value="mixed">Mixed Formats</option>
              <option value="multiple_choice">Multiple Choice</option>
              <option value="fill_in_blank">Fill in the Blanks</option>
              <option value="synonym">Synonym Identification</option>
              <option value="antonym">Antonym Identification</option>
              <option value="sentence_completion">Sentence Completion</option>
              <option value="contextual_usage">Contextual Usage</option>
              <option value="definition_matching">Definition Matching</option>
              <option value="error_identification">Error Identification</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sq-count">Questions (3–15)</Label>
            <Input
              id="sq-count"
              type="number"
              min={3}
              max={15}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sq-topic">Custom Topic (optional)</Label>
            <Input
              id="sq-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Job interviews, Business email"
            />
          </div>
        </div>
        {error ? <p className="text-xs font-semibold text-destructive">{error}</p> : null}
        <p className="text-xs text-muted-foreground">
          All AI-generated questions are strictly Zod-validated before saving into your server-graded
          quiz engine.
        </p>
        <Button type="submit" disabled={loading}>
          <Sparkles className="h-4 w-4" />
          {loading ? "Building Quiz..." : "Generate & Start Quiz"}
        </Button>
        {loading ? <AiThinkingIndicator className="mt-3" /> : null}
      </form>
    </Card>
  );
}

export function SentenceBuilderClient() {
  const [word, setWord] = React.useState("");
  const [difficulty, setDifficulty] = React.useState("Medium");
  const [context, setContext] = React.useState("Everyday conversation");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [data, setData] = React.useState<{
    word: string;
    examples: Array<{ sentence: string; context: string }>;
    fillBlankSentence: string;
    fillBlankAnswer: string;
    scrambledWords: string[];
    targetSentence: string;
  } | null>(null);
  const [blankGuess, setBlankGuess] = React.useState("");
  const [showTarget, setShowTarget] = React.useState(false);

  async function onGenerate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setShowTarget(false);
    setBlankGuess("");
    const res = await generateSentenceBuilderAction({ word, difficulty, context });
    setLoading(false);
    if (!res.ok) setError(res.error ?? "Failed to generate exercise.");
    else setData(res.data as typeof data);
  }

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <form onSubmit={onGenerate} className="grid gap-3 sm:grid-cols-4">
          <Input placeholder="Enter a word..." value={word} onChange={(e) => setWord(e.target.value)} required />
          <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </Select>
          <Select value={context} onChange={(e) => setContext(e.target.value)}>
            <option>Everyday conversation</option>
            <option>Academic writing</option>
            <option>Professional communication</option>
            <option>Formal writing</option>
            <option>Informal conversation</option>
          </Select>
          <Button type="submit" disabled={loading || !word.trim()}>
            {loading ? "Generating..." : "Generate"}
          </Button>
        </form>
        {loading ? <AiThinkingIndicator compact className="mt-3" /> : null}
        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
      </Card>

      {data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-sm font-bold">Contextual Examples for &ldquo;{data.word}&rdquo;</h2>
            <div className="mt-3 space-y-2 text-xs">
              {data.examples.map((ex, i) => (
                <div key={i} className="rounded-lg border p-3">
                  <Badge variant="primary" className="mb-1">
                    {ex.context}
                  </Badge>
                  <p>{ex.sentence}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4 p-5 text-sm">
            <div>
              <h3 className="font-bold">Fill in the Blank</h3>
              <p className="mt-1 italic text-muted-foreground">{data.fillBlankSentence}</p>
              <Input
                className="mt-2"
                placeholder="Type the missing word..."
                value={blankGuess}
                onChange={(e) => setBlankGuess(e.target.value)}
              />
              {blankGuess.trim() ? (
                <p className="mt-1 text-xs font-semibold">
                  {blankGuess.trim().toLowerCase() === data.fillBlankAnswer.toLowerCase()
                    ? "Correct!"
                    : `Expected: ${data.fillBlankAnswer}`}
                </p>
              ) : null}
            </div>
            <div className="border-t pt-4">
              <h3 className="font-bold">Rearrange the Words</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.scrambledWords.map((w, i) => (
                  <Badge key={`${w}-${i}`}>{w}</Badge>
                ))}
              </div>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowTarget((s) => !s)}>
                {showTarget ? "Hide Answer" : "Reveal Correct Sentence"}
              </Button>
              {showTarget ? <p className="mt-2 text-xs font-semibold text-primary">{data.targetSentence}</p> : null}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

export function WordComparisonClient() {
  const [input, setInput] = React.useState("Affect, Effect");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [data, setData] = React.useState<{
    title: string;
    words: Array<{ word: string; meaning: string; partOfSpeech: string; grammarNote: string; example: string }>;
    keyDifferences: string[];
    commonMistakes: string[];
    memoryTricks: string[];
    miniQuiz: { question: string; options: string[]; correctAnswer: string; explanation: string };
  } | null>(null);
  const [picked, setPicked] = React.useState("");

  async function onCompare(e: React.FormEvent) {
    e.preventDefault();
    const words = input.split(",").map((w) => w.trim()).filter(Boolean);
    setLoading(true);
    setError(null);
    setPicked("");
    const res = await compareWordsAction({ words });
    setLoading(false);
    if (!res.ok) setError(res.error ?? "Comparison failed.");
    else setData(res.data as typeof data);
  }

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <form onSubmit={onCompare} className="flex flex-wrap gap-3">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Comma-separated words, e.g. Affect, Effect"
            className="flex-1"
            required
          />
          <Button type="submit" disabled={loading}>
            <Sparkles className="h-4 w-4" />
            {loading ? "Comparing..." : "Compare Words"}
          </Button>
        </form>
        {loading ? <AiThinkingIndicator compact className="mt-3" /> : null}
        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
      </Card>

      {data ? (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {data.words.map((w) => (
              <Card key={w.word} className="p-5 text-sm">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{w.word}</h3>
                  <Badge variant="primary">{w.partOfSpeech}</Badge>
                </div>
                <p className="mt-2">{w.meaning}</p>
                <p className="mt-1 text-xs text-muted-foreground">{w.grammarNote}</p>
                <p className="mt-2 rounded-lg bg-muted p-2.5 text-xs italic">&ldquo;{w.example}&rdquo;</p>
              </Card>
            ))}
          </div>
          <Card className="p-5 text-xs space-y-2">
            <p><strong>Key differences:</strong> {data.keyDifferences.join(" · ")}</p>
            <p><strong>Memory tricks:</strong> {data.memoryTricks.join(" · ")}</p>
          </Card>
          <Card className="p-5 text-sm">
            <p className="font-bold">{data.miniQuiz.question}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {data.miniQuiz.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setPicked(opt)}
                  className="rounded-lg border px-3 py-2 text-left text-xs hover:bg-muted"
                >
                  {opt}
                </button>
              ))}
            </div>
            {picked ? (
              <p className="mt-2 text-xs font-semibold">
                {picked === data.miniQuiz.correctAnswer ? "Correct! " : `Correct: ${data.miniQuiz.correctAnswer}. `}
                {data.miniQuiz.explanation}
              </p>
            ) : null}
          </Card>
        </div>
      ) : null}
    </div>
  );
}

export function WordDiscoveryClient() {
  const [query, setQuery] = React.useState("");
  const [level, setLevel] = React.useState<LearningLevel>("Intermediate");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);
  const [data, setData] = React.useState<{
    topicSummary: string;
    words: Array<{
      word: string;
      meaning: string;
      pronunciation: string;
      partOfSpeech: string;
      exampleSentence: string;
      difficulty: "Easy" | "Medium" | "Hard";
      synonyms: string[];
      antonyms: string[];
    }>;
  } | null>(null);

  async function onDiscover(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSavedMsg(null);
    const res = await discoverWordsAction({ query, level, count: 5 });
    setLoading(false);
    if (!res.ok) setError(res.error ?? "Discovery failed.");
    else setData(res.data as typeof data);
  }

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <form onSubmit={onDiscover} className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Give me advanced words for academic writing"
            required
          />
          <Select value={level} onChange={(e) => setLevel(e.target.value as LearningLevel)}>
            {LEARNING_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
          <Button type="submit" disabled={loading || !query.trim()}>
            <Sparkles className="h-4 w-4" />
            {loading ? "Discovering..." : "Discover"}
          </Button>
        </form>
        {loading ? <AiThinkingIndicator compact className="mt-3" /> : null}
        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
        {savedMsg ? <p className="mt-2 text-xs font-semibold text-emerald-700">{savedMsg}</p> : null}
      </Card>

      {data ? (
        <div className="grid gap-4 md:grid-cols-2">
          {data.words.map((w) => (
            <Card key={w.word} className="flex flex-col justify-between gap-3 p-5 text-sm">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{w.word}</h3>
                  <Badge variant="primary">{w.difficulty}</Badge>
                </div>
                <p className="text-xs text-primary">{w.pronunciation} · {w.partOfSpeech}</p>
                <p className="mt-2">{w.meaning}</p>
                <p className="mt-2 text-xs italic text-muted-foreground">&ldquo;{w.exampleSentence}&rdquo;</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  const res = await saveDiscoveredWordDraftAction(w);
                  if (res.ok) setSavedMsg(res.message ?? "Saved for review.");
                  else setError(res.error ?? "Could not save.");
                }}
              >
                Save &amp; Submit for Library Review
              </Button>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function DailyPlanClient({
  initialPlan,
  initialTasks
}: {
  initialPlan: { summary: string; duration_minutes: number; difficulty: string } | null;
  initialTasks: Array<{
    id: string;
    task_type: string;
    title: string;
    description: string;
    duration_minutes: number;
    target_href: string;
    is_completed: boolean;
  }>;
}) {
  const router = useRouter();
  const [durationMinutes, setDurationMinutes] = React.useState(initialPlan?.duration_minutes ?? 20);
  const [difficulty, setDifficulty] = React.useState(initialPlan?.difficulty ?? "Mixed");
  const [wordGoal, setWordGoal] = React.useState(5);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onGenerate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await generateDailyPlanAction({ durationMinutes, difficulty, wordGoal, categories: [] });
    setLoading(false);
    if (!res.ok) setError(res.error ?? "Failed to generate plan.");
    else router.refresh();
  }

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <form onSubmit={onGenerate} className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="dp-min">Duration (mins)</Label>
            <Input
              id="dp-min"
              type="number"
              min={10}
              max={120}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="dp-diff">Difficulty</Label>
            <Select id="dp-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="Mixed">Mixed</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="dp-goal">Word Goal</Label>
            <Input
              id="dp-goal"
              type="number"
              min={1}
              max={20}
              value={wordGoal}
              onChange={(e) => setWordGoal(Number(e.target.value))}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full" disabled={loading}>
              <Sparkles className="h-4 w-4" />
              {loading ? "Planning..." : initialPlan ? "Regenerate Plan" : "Generate Today's Plan"}
            </Button>
          </div>
        </form>
        {loading ? <AiThinkingIndicator compact className="mt-3" /> : null}
        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
      </Card>

      {initialPlan ? (
        <Card className="p-6">
          <p className="text-sm text-muted-foreground">{initialPlan.summary}</p>
          <div className="mt-4 space-y-2.5">
            {initialTasks.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border p-3.5">
                <label className="flex flex-1 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={t.is_completed}
                    onChange={async (e) => {
                      await toggleDailyTaskAction(t.id, e.target.checked);
                      router.refresh();
                    }}
                    className="mt-1 h-4 w-4 accent-primary"
                  />
                  <div>
                    <p className={`text-sm font-semibold ${t.is_completed ? "line-through opacity-60" : ""}`}>
                      {t.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t.description} · {t.duration_minutes} min
                    </p>
                  </div>
                </label>
                <Link href={t.target_href} className="text-xs font-semibold text-primary hover:underline">
                  Open →
                </Link>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

export function RevisionCardSession({
  words
}: {
  words: Array<{ id: string; word: string; definition: string; example_sentence: string; difficulty: string }>;
}) {
  const router = useRouter();
  const [idx, setIdx] = React.useState(0);
  const [revealed, setRevealed] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const current = words[idx];
  if (!current) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        <Check className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
        All due words reviewed! Come back when your next spaced-repetition interval arrives.
      </Card>
    );
  }

  async function rate(rating: "easy" | "medium" | "difficult") {
    if (!current) return;
    setBusy(true);
    const res = await submitWordReviewAction(current.id, rating);
    setBusy(false);
    setMsg(res.ok ? res.message ?? null : res.error ?? null);
    setRevealed(false);
    setIdx((i) => i + 1);
    router.refresh();
  }

  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <Badge>{idx + 1} / {words.length} due</Badge>
      <h2 className="mt-4 text-3xl font-extrabold">{current.word}</h2>
      {revealed ? (
        <div className="mt-5 space-y-2 rounded-xl bg-muted p-4 text-left text-sm">
          <p className="font-semibold">{current.definition}</p>
          <p className="text-xs italic text-muted-foreground">&ldquo;{current.example_sentence}&rdquo;</p>
        </div>
      ) : (
        <Button className="mt-6" variant="secondary" onClick={() => setRevealed(true)}>
          Reveal Meaning
        </Button>
      )}
      {revealed ? (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button variant="outline" disabled={busy} onClick={() => rate("difficult")}>Difficult (1d)</Button>
          <Button variant="secondary" disabled={busy} onClick={() => rate("medium")}>Medium</Button>
          <Button disabled={busy} onClick={() => rate("easy")}>Easy</Button>
        </div>
      ) : null}
      {msg ? <p className="mt-3 text-xs text-primary">{msg}</p> : null}
    </Card>
  );
}

export function AiPreferencesForm({
  initial
}: {
  initial: {
    proficiency_level: LearningLevel;
    explanation_complexity: "simple" | "normal" | "advanced";
    daily_study_minutes: number;
    correction_style: "gentle" | "balanced" | "strict";
  } | null;
}) {
  const [proficiencyLevel, setProficiencyLevel] = React.useState<LearningLevel>(
    initial?.proficiency_level ?? "Intermediate"
  );
  const [explanationComplexity, setExplanationComplexity] = React.useState<
    "simple" | "normal" | "advanced"
  >(initial?.explanation_complexity ?? "normal");
  const [dailyStudyMinutes, setDailyStudyMinutes] = React.useState(initial?.daily_study_minutes ?? 15);
  const [correctionStyle, setCorrectionStyle] = React.useState<"gentle" | "balanced" | "strict">(
    initial?.correction_style ?? "gentle"
  );
  const [msg, setMsg] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await saveAiPreferencesAction({
      proficiencyLevel,
      explanationComplexity,
      learningGoals: ["vocabulary", "speaking"],
      preferredCategories: [],
      dailyStudyMinutes,
      correctionStyle
    });
    setSaving(false);
    setMsg(res.ok ? res.message ?? "Saved." : res.error ?? "Failed.");
  }

  return (
    <Card className="p-5">
      <h2 className="text-sm font-bold">AI Personalization Preferences</h2>
      <form onSubmit={onSave} className="mt-3 grid gap-3 sm:grid-cols-4">
        <Select value={proficiencyLevel} onChange={(e) => setProficiencyLevel(e.target.value as LearningLevel)}>
          {LEARNING_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </Select>
        <Select
          value={explanationComplexity}
          onChange={(e) => setExplanationComplexity(e.target.value as "simple" | "normal" | "advanced")}
        >
          <option value="simple">Simple</option>
          <option value="normal">Normal</option>
          <option value="advanced">Advanced</option>
        </Select>
        <Select
          value={correctionStyle}
          onChange={(e) => setCorrectionStyle(e.target.value as "gentle" | "balanced" | "strict")}
        >
          <option value="gentle">Gentle Corrections</option>
          <option value="balanced">Balanced</option>
          <option value="strict">Strict</option>
        </Select>
        <div className="flex gap-2">
          <Input
            type="number"
            min={5}
            max={180}
            value={dailyStudyMinutes}
            onChange={(e) => setDailyStudyMinutes(Number(e.target.value))}
          />
          <Button type="submit" size="sm" disabled={saving}>Save</Button>
        </div>
      </form>
      {msg ? <p className="mt-2 text-xs text-primary">{msg}</p> : null}
    </Card>
  );
}
