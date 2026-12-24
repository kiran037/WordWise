import { createAdminSupabaseClient } from "./supabase.js";

/**
 * Lightweight in-memory vocabulary RAG index for WordWise's curated 546-word catalog.
 *
 * Why in-memory instead of pgvector?
 * - Total published catalog is ~546 rows (~190 KB RAM).
 * - Remote Supabase RTT measured ~180 ms/query; in-memory lookup runs in < 0.5 ms.
 * - Zero extra infrastructure, zero embedding generation cost, zero private user data.
 */

export interface VocabRagEntry {
  word: string;
  lower: string;
  partOfSpeech: string;
  difficulty: string;
  definition: string;
  exampleSentence: string;
  synonyms: string[];
  antonyms: string[];
  /** Pre-tokenized lowercase keywords for fast matching. */
  searchTokens: Set<string>;
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "what", "when", "where", "which", "who",
  "how", "why", "are", "was", "were", "have", "has", "had", "not", "but", "you", "your", "can",
  "could", "would", "should", "will", "about", "into", "more", "some", "mean", "means", "meaning",
  "word", "words", "difference", "between", "explain", "give", "example", "examples", "sentence",
  "sentences", "use", "using", "used", "define", "definition", "tell", "teach", "help", "please",
  "make", "like", "just", "very", "also", "then", "than", "them", "they", "their", "there", "here"
]);

const CATALOG_TTL_MS = 10 * 60 * 1000; // 10 minutes
let cachedEntries: VocabRagEntry[] | null = null;
let cachedAt = 0;
let loadingPromise: Promise<VocabRagEntry[]> | null = null;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^['-]+|['-]+$/g, ""))
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

async function loadCatalog(): Promise<VocabRagEntry[]> {
  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("vocabulary_words")
      .select("word, part_of_speech, difficulty, definition, example_sentence, synonyms, antonyms")
      .eq("status", "published")
      .limit(2000);

    if (error || !data) {
      return cachedEntries ?? [];
    }

    const entries: VocabRagEntry[] = data.map((row) => {
      const word = String(row.word ?? "");
      const definition = String(row.definition ?? "");
      const synonyms = Array.isArray(row.synonyms) ? row.synonyms.map(String) : [];
      const antonyms = Array.isArray(row.antonyms) ? row.antonyms.map(String) : [];
      const tokenSet = new Set<string>([
        ...tokenize(word),
        ...synonyms.flatMap((s) => tokenize(s)),
        ...antonyms.flatMap((a) => tokenize(a)),
        ...tokenize(definition)
      ]);
      return {
        word,
        lower: word.toLowerCase(),
        partOfSpeech: String(row.part_of_speech ?? ""),
        difficulty: String(row.difficulty ?? ""),
        definition,
        exampleSentence: String(row.example_sentence ?? ""),
        synonyms,
        antonyms,
        searchTokens: tokenSet
      };
    });

    cachedEntries = entries;
    cachedAt = Date.now();
    return entries;
  } catch {
    return cachedEntries ?? [];
  } finally {
    loadingPromise = null;
  }
}

export function invalidateVocabRagCache(): void {
  cachedEntries = null;
  cachedAt = 0;
}

async function getEntries(): Promise<VocabRagEntry[]> {
  if (cachedEntries && Date.now() - cachedAt < CATALOG_TTL_MS) {
    return cachedEntries;
  }
  if (!loadingPromise) {
    loadingPromise = loadCatalog();
  }
  // If we already have stale entries, return them immediately and refresh in background!
  if (cachedEntries) {
    return cachedEntries;
  }
  return loadingPromise;
}

/** Pre-warms the in-memory vocabulary catalog on server startup without blocking listen(). */
export function warmVocabRagCache(): void {
  void getEntries();
}

export interface RagResult {
  entries: VocabRagEntry[];
  contextText: string;
  durationMs: number;
}

/**
 * Retrieves up to `limit` relevant published WordWise vocabulary entries for a query.
 * - Never returns private user data.
 * - Caps output to compact lines (~40-60 tokens/entry) to minimize prompt size.
 */
export async function retrieveVocabContext(query: string, limit = 3): Promise<RagResult> {
  const t0 = performance.now();
  const tokens = Array.from(new Set(tokenize(query))).slice(0, 12);
  if (tokens.length === 0) {
    return { entries: [], contextText: "", durationMs: 0 };
  }

  const entries = await getEntries();
  if (entries.length === 0) {
    return { entries: [], contextText: "", durationMs: Number((performance.now() - t0).toFixed(2)) };
  }

  const scored: Array<{ entry: VocabRagEntry; score: number }> = [];
  for (const entry of entries) {
    let score = 0;
    for (const tok of tokens) {
      if (entry.lower === tok) {
        score += 100; // Exact headword match
      } else if (entry.lower.startsWith(tok) && tok.length >= 4) {
        score += 40;
      } else if (entry.synonyms.some((s) => s.toLowerCase() === tok)) {
        score += 20;
      } else if (entry.antonyms.some((a) => a.toLowerCase() === tok)) {
        score += 15;
      } else if (entry.searchTokens.has(tok)) {
        score += 5;
      }
    }
    if (score >= 15) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit).map((s) => s.entry);
  const contextText =
    top.length > 0
      ? [
          "WordWise Dictionary Context (align definitions accurately):",
          ...top.map((e) => {
            const syn = e.synonyms.length ? ` | Synonyms: ${e.synonyms.slice(0, 4).join(", ")}` : "";
            const ant = e.antonyms.length ? ` | Antonyms: ${e.antonyms.slice(0, 3).join(", ")}` : "";
            return `- ${e.word} (${e.partOfSpeech}, ${e.difficulty}): ${e.definition}${syn}${ant} | Example: "${e.exampleSentence}"`;
          })
        ].join("\n")
      : "";

  return {
    entries: top,
    contextText,
    durationMs: Number((performance.now() - t0).toFixed(2))
  };
}
