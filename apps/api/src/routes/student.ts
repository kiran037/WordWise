import { Router } from "express";
import { isDrizzleConfigured } from "../db/client.js";
import {
  drizzleListUserBookmarks,
  drizzleListVisibleCategories,
  drizzleSearchPublishedVocabulary,
  drizzleToggleBookmark,
  drizzleToggleProgress
} from "../db/queries.js";
import { ApiError, asyncRoute, parseOrThrow, sendOk } from "../lib/errors.js";
import {
  feedbackCreateSchema,
  profilePatchSchema,
  revisionReviewSchema,
  settingsPutSchema,
  toggleWordSchema
} from "../lib/schemas.js";
import { createUserSupabaseClient } from "../lib/supabase.js";
import { requireAuth } from "../middleware/auth.js";

export const studentRouter = Router();
studentRouter.use(requireAuth);

function computeNextSchedule(
  rating: "easy" | "medium" | "difficult",
  currentInterval: number,
  currentEase: number,
  currentReps: number,
  currentLapses: number
) {
  let intervalDays = 1;
  let easeFactor = currentEase;
  let repetitions = currentReps;
  let lapses = currentLapses;
  if (rating === "difficult") {
    intervalDays = 1;
    easeFactor = Math.max(1.3, Number((currentEase - 0.2).toFixed(2)));
    repetitions = 0;
    lapses += 1;
  } else if (rating === "medium") {
    intervalDays = Math.min(180, Math.max(2, Math.round(currentInterval * 1.6)));
    easeFactor = Math.max(1.3, Number((currentEase - 0.05).toFixed(2)));
    repetitions += 1;
  } else {
    intervalDays = Math.min(180, Math.max(3, Math.round(currentInterval * currentEase)));
    easeFactor = Math.min(3.0, Number((currentEase + 0.1).toFixed(2)));
    repetitions += 1;
  }
  const nextReviewAt = new Date(Date.now() + intervalDays * 86_400_000).toISOString();
  return { intervalDays, easeFactor, repetitions, lapses, nextReviewAt };
}

studentRouter.get(
  "/dashboard",
  asyncRoute(async (req, res) => {
    const auth = req.auth!;
    const sb = createUserSupabaseClient(auth.accessToken);
    const [
      { count: totalWords },
      { count: learnedCount },
      { count: bookmarkedCount },
      { data: attempts },
      { data: settings },
      { data: categories }
    ] = await Promise.all([
      sb.from("vocabulary_words").select("id", { count: "exact", head: true }).eq("status", "published"),
      sb
        .from("user_progress")
        .select("id", { count: "exact", head: true })
        .eq("user_id", auth.userId)
        .eq("is_learned", true),
      sb
        .from("bookmarks")
        .select("id", { count: "exact", head: true })
        .eq("user_id", auth.userId),
      sb
        .from("quiz_attempts")
        .select("id, difficulty, total_questions, correct_answers, score_percentage, time_taken, completed_at")
        .eq("user_id", auth.userId)
        .eq("status", "completed")
        .order("completed_at", { ascending: false })
        .limit(10),
      sb
        .from("user_settings")
        .select("daily_goal, theme, preferred_difficulty")
        .eq("user_id", auth.userId)
        .maybeSingle(),
      sb
        .from("vocabulary_categories")
        .select("id, name, slug, icon, color, display_order")
        .eq("is_visible", true)
        .order("display_order", { ascending: true })
    ]);

    const completed = attempts ?? [];
    const avgAccuracy =
      completed.length > 0
        ? Math.round(
            completed.reduce((sum, a) => sum + Number(a.score_percentage ?? 0), 0) / completed.length
          )
        : 0;
    const totalStudySeconds = completed.reduce((sum, a) => sum + Number(a.time_taken ?? 0), 0);

    return sendOk(res, {
      totalWords: totalWords ?? 0,
      learnedCount: learnedCount ?? 0,
      bookmarkedCount: bookmarkedCount ?? 0,
      quizzesCompleted: completed.length,
      averageAccuracy: avgAccuracy,
      totalStudySeconds,
      dailyGoal: Number(settings?.daily_goal ?? 5),
      categories: categories ?? [],
      recentQuizzes: completed.slice(0, 5)
    });
  })
);

studentRouter.get(
  "/categories",
  asyncRoute(async (req, res) => {
    if (isDrizzleConfigured()) {
      const categories = await drizzleListVisibleCategories();
      return sendOk(res, { categories });
    }
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("vocabulary_categories")
      .select("id, name, slug, description, icon, color, display_order")
      .eq("is_visible", true)
      .order("display_order", { ascending: true })
      .order("name", { ascending: true });
    if (error) throw new ApiError(500, "DB_ERROR", "Could not load categories.");
    return sendOk(res, { categories: data ?? [] });
  })
);

studentRouter.get(
  "/vocabulary",
  asyncRoute(async (req, res) => {
    const auth = req.auth!;
    const sb = createUserSupabaseClient(auth.accessToken);
    const q = String(req.query.q ?? "").trim();
    const category = String(req.query.category ?? "").trim();
    const difficulty = String(req.query.difficulty ?? "").trim();
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 24) || 24));
    if (isDrizzleConfigured()) {
      const result = await drizzleSearchPublishedVocabulary({
        q,
        categoryId: category || undefined,
        difficulty: difficulty || undefined,
        page,
        pageSize
      });
      return sendOk(res, {
        words: result.words,
        page,
        pageSize,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / pageSize))
      });
    }

    const offset = (page - 1) * pageSize;

    let query = sb
      .from("vocabulary_words")
      .select(
        "id, word, slug, pronunciation, part_of_speech, definition, detailed_definition, explanation, example_sentence, extra_examples, synonyms, antonyms, difficulty, status, category_id, vocabulary_categories(id, name, slug, color)",
        { count: "exact" }
      )
      .eq("status", "published")
      .order("word", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (q) {
      const safe = q.replace(/[%_,()]/g, " ").trim();
      if (safe) {
        query = query.or(`word.ilike.%${safe}%,definition.ilike.%${safe}%,explanation.ilike.%${safe}%`);
      }
    }
    if (category) query = query.eq("category_id", category);
    if (difficulty && difficulty !== "all") query = query.eq("difficulty", difficulty);

    const { data, count, error } = await query;
    if (error) throw new ApiError(500, "DB_ERROR", "Could not query vocabulary.");
    return sendOk(res, {
      words: data ?? [],
      page,
      pageSize,
      total: count ?? 0,
      totalPages: Math.max(1, Math.ceil((count ?? 0) / pageSize))
    });
  })
);

studentRouter.get(
  "/vocabulary/:slug",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const slug = String(req.params.slug ?? "").trim().toLowerCase();
    const { data, error } = await sb
      .from("vocabulary_words")
      .select(
        "id, word, slug, pronunciation, part_of_speech, definition, detailed_definition, explanation, example_sentence, extra_examples, synonyms, antonyms, difficulty, status, updated_at, vocabulary_categories(id, name, slug, color)"
      )
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    if (error) throw new ApiError(500, "DB_ERROR", "Could not fetch word.");
    if (!data) throw new ApiError(404, "NOT_FOUND", "Vocabulary word not found.");
    return sendOk(res, { word: data });
  })
);

studentRouter.get(
  "/wotd",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const today = new Date().toISOString().slice(0, 10);
    const { data: pinned } = await sb
      .from("word_of_the_day")
      .select("word_id, vocabulary_words(*)")
      .eq("day_date", today)
      .maybeSingle();
    if (pinned?.vocabulary_words) {
      return sendOk(res, { dayDate: today, word: pinned.vocabulary_words });
    }
    const { data: pool } = await sb
      .from("vocabulary_words")
      .select("id, word, slug, pronunciation, part_of_speech, definition, example_sentence, difficulty")
      .eq("status", "published")
      .order("word", { ascending: true });
    if (!pool || pool.length === 0) return sendOk(res, { dayDate: today, word: null });
    const daySeed = Number(today.replace(/-/g, ""));
    const chosen = pool[daySeed % pool.length] ?? pool[0];
    return sendOk(res, { dayDate: today, word: chosen });
  })
);

studentRouter.get(
  "/bookmarks",
  asyncRoute(async (req, res) => {
    if (isDrizzleConfigured()) {
      const rows = await drizzleListUserBookmarks(req.auth!.userId);
      return sendOk(res, {
        bookmarks: rows.map((r) => ({
          id: r.id,
          word_id: r.word_id,
          created_at: r.created_at,
          vocabulary_words: {
            id: r.word_id,
            word: r.word,
            slug: r.slug,
            definition: r.definition,
            pronunciation: r.pronunciation,
            part_of_speech: r.part_of_speech,
            difficulty: r.difficulty
          }
        }))
      });
    }
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("bookmarks")
      .select("id, word_id, created_at, vocabulary_words(id, word, slug, definition, pronunciation, part_of_speech, difficulty)")
      .eq("user_id", req.auth!.userId)
      .order("created_at", { ascending: false });
    if (error) throw new ApiError(500, "DB_ERROR", "Could not load bookmarks.");
    return sendOk(res, { bookmarks: data ?? [] });
  })
);

studentRouter.post(
  "/bookmarks/toggle",
  asyncRoute(async (req, res) => {
    const { wordId } = parseOrThrow(toggleWordSchema, req.body);
    const userId = req.auth!.userId;
    if (isDrizzleConfigured()) {
      return sendOk(res, await drizzleToggleBookmark(userId, wordId));
    }
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data: existing } = await sb
      .from("bookmarks")
      .select("id")
      .eq("user_id", userId)
      .eq("word_id", wordId)
      .maybeSingle();
    if (existing) {
      await sb.from("bookmarks").delete().eq("id", existing.id).eq("user_id", userId);
      return sendOk(res, { wordId, isBookmarked: false });
    }
    const { error } = await sb.from("bookmarks").insert({ user_id: userId, word_id: wordId });
    if (error) throw new ApiError(400, "BOOKMARK_ERROR", "Could not bookmark word.");
    return sendOk(res, { wordId, isBookmarked: true });
  })
);

studentRouter.post(
  "/progress/toggle",
  asyncRoute(async (req, res) => {
    const { wordId } = parseOrThrow(toggleWordSchema, req.body);
    const userId = req.auth!.userId;
    if (isDrizzleConfigured()) {
      return sendOk(res, await drizzleToggleProgress(userId, wordId));
    }
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data: existing } = await sb
      .from("user_progress")
      .select("id, is_learned, times_reviewed")
      .eq("user_id", userId)
      .eq("word_id", wordId)
      .maybeSingle();
    const nextLearned = existing ? !existing.is_learned : true;
    const nextReviewed = (existing?.times_reviewed ?? 0) + 1;
    const { error } = await sb.from("user_progress").upsert(
      {
        user_id: userId,
        word_id: wordId,
        is_learned: nextLearned,
        times_reviewed: nextReviewed,
        last_reviewed_at: new Date().toISOString()
      },
      { onConflict: "user_id,word_id" }
    );
    if (error) throw new ApiError(400, "PROGRESS_ERROR", "Could not update learning progress.");
    return sendOk(res, { wordId, isLearned: nextLearned, timesReviewed: nextReviewed });
  })
);

studentRouter.get(
  "/revision",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const nowIso = new Date().toISOString();
    const { data, error } = await sb
      .from("word_review_schedules")
      .select("id, word_id, interval_days, ease_factor, repetitions, last_rating, next_review_at, vocabulary_words(id, word, slug, definition, pronunciation, difficulty)")
      .eq("user_id", req.auth!.userId)
      .order("next_review_at", { ascending: true })
      .limit(50);
    if (error) throw new ApiError(500, "DB_ERROR", "Could not load revision schedule.");
    const items = data ?? [];
    return sendOk(res, {
      dueCount: items.filter((i) => i.next_review_at <= nowIso).length,
      items
    });
  })
);

studentRouter.post(
  "/revision/review",
  asyncRoute(async (req, res) => {
    const { wordId, rating } = parseOrThrow(revisionReviewSchema, req.body);
    const userId = req.auth!.userId;
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data: existing } = await sb
      .from("word_review_schedules")
      .select("interval_days, ease_factor, repetitions, lapses")
      .eq("user_id", userId)
      .eq("word_id", wordId)
      .maybeSingle();

    const prevInterval = Number(existing?.interval_days ?? 0);
    const next = computeNextSchedule(
      rating,
      Math.max(1, prevInterval),
      Number(existing?.ease_factor ?? 2.5),
      Number(existing?.repetitions ?? 0),
      Number(existing?.lapses ?? 0)
    );

    const nowIso = new Date().toISOString();
    const { error } = await sb.from("word_review_schedules").upsert(
      {
        user_id: userId,
        word_id: wordId,
        interval_days: next.intervalDays,
        ease_factor: next.easeFactor,
        repetitions: next.repetitions,
        lapses: next.lapses,
        last_rating: rating,
        last_reviewed_at: nowIso,
        next_review_at: next.nextReviewAt
      },
      { onConflict: "user_id,word_id" }
    );
    if (error) throw new ApiError(400, "REVISION_ERROR", "Could not record revision.");
    await sb.from("word_review_history").insert({
      user_id: userId,
      word_id: wordId,
      rating,
      previous_interval: prevInterval,
      new_interval: next.intervalDays
    });
    return sendOk(res, next);
  })
);

studentRouter.get(
  "/profile",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("profiles")
      .select("id, full_name, email, avatar_url, account_status, created_at, updated_at")
      .eq("id", req.auth!.userId)
      .single();
    if (error) throw new ApiError(404, "NOT_FOUND", "Profile not found.");
    return sendOk(res, { profile: data });
  })
);

studentRouter.patch(
  "/profile",
  asyncRoute(async (req, res) => {
    const { fullName } = parseOrThrow(profilePatchSchema, req.body);
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", req.auth!.userId)
      .select("id, full_name, email, avatar_url")
      .single();
    if (error) throw new ApiError(400, "UPDATE_ERROR", "Could not update profile.");
    return sendOk(res, { profile: data });
  })
);

studentRouter.get(
  "/settings",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data } = await sb
      .from("user_settings")
      .select("theme, daily_goal, preferred_difficulty, pronunciation_rate, pronunciation_accent, auto_play_audio, notification_preferences")
      .eq("user_id", req.auth!.userId)
      .maybeSingle();
    return sendOk(res, { settings: data ?? null });
  })
);

studentRouter.put(
  "/settings",
  asyncRoute(async (req, res) => {
    const body = parseOrThrow(settingsPutSchema, req.body);
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { error } = await sb.from("user_settings").upsert(
      {
        user_id: req.auth!.userId,
        theme: body.theme,
        daily_goal: body.dailyGoal,
        preferred_difficulty: body.preferredDifficulty,
        pronunciation_rate: body.pronunciationRate,
        pronunciation_accent: body.pronunciationAccent,
        auto_play_audio: body.autoPlayAudio,
        notification_preferences: body.notificationPreferences
      },
      { onConflict: "user_id" }
    );
    if (error) throw new ApiError(400, "SETTINGS_ERROR", "Could not save settings.");
    return sendOk(res, { saved: true });
  })
);

studentRouter.post(
  "/feedback",
  asyncRoute(async (req, res) => {
    const { subject, message } = parseOrThrow(feedbackCreateSchema, req.body);
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("feedback")
      .insert({ user_id: req.auth!.userId, subject, message, status: "open" })
      .select("id, subject, status, created_at")
      .single();
    if (error) throw new ApiError(400, "FEEDBACK_ERROR", "Could not submit feedback.");
    return sendOk(res, { feedback: data }, 201);
  })
);
