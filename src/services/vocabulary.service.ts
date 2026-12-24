import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTodayUtcDateString, selectDeterministicWordIndex, slugifyText } from "@/lib/utils/learning";
import type {
  DifficultyLevel,
  VocabularyCategoryRow,
  VocabularyWordRow,
  VocabularyWordWithCategory
} from "@/types/database";

export interface CategorySummary extends VocabularyCategoryRow {
  wordCount: number;
  learnedCount: number;
}

export interface VocabularyListFilters {
  search?: string;
  categorySlug?: string;
  difficulty?: DifficultyLevel;
  status?: "all" | "learned" | "unlearned" | "bookmarked";
  sort?: "az" | "za" | "difficulty" | "newest" | "oldest";
  page?: number;
  pageSize?: number;
}

export interface EnrichedVocabularyWord extends VocabularyWordWithCategory {
  isLearned: boolean;
  isBookmarked: boolean;
  timesReviewed: number;
}

export async function getVisibleCategoriesWithProgress(userId: string): Promise<CategorySummary[]> {
  const supabase = await createSupabaseServerClient();
  const [{ data: categories }, { data: words }, { data: progress }] = await Promise.all([
    supabase.from("vocabulary_categories").select("*").eq("is_visible", true).order("name"),
    supabase.from("vocabulary_words").select("id, category_id").eq("status", "published"),
    supabase.from("user_progress").select("word_id").eq("user_id", userId).eq("is_learned", true)
  ]);

  const learnedSet = new Set((progress ?? []).map((p) => p.word_id as string));
  const counts = new Map<string, { total: number; learned: number }>();

  for (const w of words ?? []) {
    const cid = w.category_id as string;
    const entry = counts.get(cid) ?? { total: 0, learned: 0 };
    entry.total += 1;
    if (learnedSet.has(w.id as string)) entry.learned += 1;
    counts.set(cid, entry);
  }

  return (categories ?? []).map((cat) => {
    const row = cat as VocabularyCategoryRow;
    const stat = counts.get(row.id) ?? { total: 0, learned: 0 };
    return { ...row, wordCount: stat.total, learnedCount: stat.learned };
  });
}

export async function listPublishedVocabulary(
  userId: string,
  filters: VocabularyListFilters = {}
): Promise<{ items: EnrichedVocabularyWord[]; total: number; page: number; pageSize: number }> {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, filters.pageSize ?? 18));

  const [{ data: rawWords }, { data: progressRows }, { data: bookmarkRows }] = await Promise.all([
    supabase
      .from("vocabulary_words")
      .select("*, category:vocabulary_categories(id, name, slug, icon, color)")
      .eq("status", "published"),
    supabase
      .from("user_progress")
      .select("word_id, is_learned, times_reviewed")
      .eq("user_id", userId),
    supabase.from("bookmarks").select("word_id").eq("user_id", userId)
  ]);

  const progressMap = new Map<string, { isLearned: boolean; timesReviewed: number }>();
  for (const p of progressRows ?? []) {
    progressMap.set(p.word_id as string, {
      isLearned: Boolean(p.is_learned),
      timesReviewed: Number(p.times_reviewed ?? 0)
    });
  }
  const bookmarkSet = new Set((bookmarkRows ?? []).map((b) => b.word_id as string));

  let items: EnrichedVocabularyWord[] = (rawWords ?? []).map((row) => {
    const w = row as VocabularyWordWithCategory;
    const prog = progressMap.get(w.id);
    return {
      ...w,
      isLearned: prog?.isLearned ?? false,
      isBookmarked: bookmarkSet.has(w.id),
      timesReviewed: prog?.timesReviewed ?? 0
    };
  });

  if (filters.categorySlug) {
    items = items.filter((w) => w.category?.slug === filters.categorySlug);
  }
  if (filters.difficulty) {
    items = items.filter((w) => w.difficulty === filters.difficulty);
  }
  if (filters.status === "learned") {
    items = items.filter((w) => w.isLearned);
  } else if (filters.status === "unlearned") {
    items = items.filter((w) => !w.isLearned);
  } else if (filters.status === "bookmarked") {
    items = items.filter((w) => w.isBookmarked);
  }
  const q = filters.search?.trim().toLowerCase();
  if (q) {
    items = items.filter((w) => {
      const hay = [
        w.word,
        w.definition,
        w.explanation,
        w.example_sentence,
        w.category?.name ?? "",
        ...(w.synonyms ?? []),
        ...(w.antonyms ?? [])
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  const diffRank: Record<DifficultyLevel, number> = { Easy: 1, Medium: 2, Hard: 3 };
  switch (filters.sort) {
    case "za":
      items.sort((a, b) => b.word.localeCompare(a.word));
      break;
    case "difficulty":
      items.sort((a, b) => diffRank[a.difficulty] - diffRank[b.difficulty] || a.word.localeCompare(b.word));
      break;
    case "newest":
      items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
    case "oldest":
      items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      break;
    default:
      items.sort((a, b) => a.word.localeCompare(b.word));
  }

  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    page,
    pageSize
  };
}

export async function getWordBySlugForUser(
  userId: string,
  slug: string
): Promise<{ word: EnrichedVocabularyWord | null; related: VocabularyWordRow[] }> {
  const supabase = await createSupabaseServerClient();
  const normalizedSlug = slugifyText(slug);

  const { data: rawWord } = await supabase
    .from("vocabulary_words")
    .select("*, category:vocabulary_categories(id, name, slug, icon, color)")
    .eq("status", "published")
    .eq("slug", normalizedSlug)
    .maybeSingle();

  if (!rawWord) {
    return { word: null, related: [] };
  }

  const word = rawWord as VocabularyWordWithCategory;
  const [{ data: prog }, { data: bm }, { data: relatedRows }] = await Promise.all([
    supabase
      .from("user_progress")
      .select("is_learned, times_reviewed")
      .eq("user_id", userId)
      .eq("word_id", word.id)
      .maybeSingle(),
    supabase
      .from("bookmarks")
      .select("id")
      .eq("user_id", userId)
      .eq("word_id", word.id)
      .maybeSingle(),
    supabase
      .from("vocabulary_words")
      .select("*")
      .eq("status", "published")
      .eq("category_id", word.category_id)
      .neq("id", word.id)
      .order("word")
      .limit(4)
  ]);

  return {
    word: {
      ...word,
      isLearned: Boolean(prog?.is_learned),
      isBookmarked: Boolean(bm),
      timesReviewed: Number(prog?.times_reviewed ?? 0)
    },
    related: (relatedRows ?? []) as VocabularyWordRow[]
  };
}

/**
 * Returns the consistent published Word of the Day for the current UTC date.
 * Checks `word_of_the_day` table first; falls back deterministically to a published word.
 */
export async function getWordOfTheDayForUser(userId: string): Promise<EnrichedVocabularyWord | null> {
  const supabase = await createSupabaseServerClient();
  const today = getTodayUtcDateString();

  const { data: pinned } = await supabase
    .from("word_of_the_day")
    .select("word_id")
    .eq("day_date", today)
    .maybeSingle();

  let selectedWord: VocabularyWordWithCategory | null = null;

  if (pinned?.word_id) {
    const { data: pinnedWord } = await supabase
      .from("vocabulary_words")
      .select("*, category:vocabulary_categories(id, name, slug, icon, color)")
      .eq("id", pinned.word_id)
      .eq("status", "published")
      .maybeSingle();
    selectedWord = (pinnedWord as VocabularyWordWithCategory | null) ?? null;
  }

  if (!selectedWord) {
    const { data: publishedWords } = await supabase
      .from("vocabulary_words")
      .select("*, category:vocabulary_categories(id, name, slug, icon, color)")
      .eq("status", "published")
      .order("word");

    const list = (publishedWords ?? []) as VocabularyWordWithCategory[];
    if (list.length === 0) return null;
    const idx = selectDeterministicWordIndex(today, list.length);
    selectedWord = list[idx] ?? list[0] ?? null;
  }

  if (!selectedWord) return null;

  const [{ data: prog }, { data: bm }] = await Promise.all([
    supabase
      .from("user_progress")
      .select("is_learned, times_reviewed")
      .eq("user_id", userId)
      .eq("word_id", selectedWord.id)
      .maybeSingle(),
    supabase
      .from("bookmarks")
      .select("id")
      .eq("user_id", userId)
      .eq("word_id", selectedWord.id)
      .maybeSingle()
  ]);

  return {
    ...selectedWord,
    isLearned: Boolean(prog?.is_learned),
    isBookmarked: Boolean(bm),
    timesReviewed: Number(prog?.times_reviewed ?? 0)
  };
}
