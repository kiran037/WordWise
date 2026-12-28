import { Router } from "express";
import { ApiError, asyncRoute, parseOrThrow, requireUuidParam, sendOk } from "../lib/errors.js";
import {
  categoryWriteSchema,
  feedbackAdminPatchSchema,
  userStatusPatchSchema,
  vocabWriteSchema
} from "../lib/schemas.js";
import { createAdminSupabaseClient, createUserSupabaseClient, writeAuditLog } from "../lib/supabase.js";
import { invalidateVocabRagCache } from "../lib/vocab-rag.js";
import { redisDelKeys } from "../lib/redis-cache.js";
import { invalidateAuthCacheForUser, requireAuth, requirePermission, requireRole } from "../middleware/auth.js";

export const adminRouter = Router();
adminRouter.use(requireAuth);
adminRouter.use(requireRole("admin", "super_admin"));

adminRouter.get(
  "/overview",
  requirePermission("admin:dashboard"),
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const [usersRes, wordsRes, pubWordsRes, catsRes, quizzesRes, feedbackRes] = await Promise.all([
      sb.from("profiles").select("id", { count: "exact", head: true }),
      sb.from("vocabulary_words").select("id", { count: "exact", head: true }),
      sb.from("vocabulary_words").select("id", { count: "exact", head: true }).eq("status", "published"),
      sb.from("vocabulary_categories").select("id", { count: "exact", head: true }),
      sb.from("quiz_attempts").select("id", { count: "exact", head: true }).eq("status", "completed"),
      sb.from("feedback").select("id", { count: "exact", head: true }).eq("status", "open")
    ]);
    return sendOk(res, {
      totalUsers: usersRes.count ?? 0,
      totalWords: wordsRes.count ?? 0,
      publishedWords: pubWordsRes.count ?? 0,
      totalCategories: catsRes.count ?? 0,
      completedQuizzes: quizzesRes.count ?? 0,
      openFeedback: feedbackRes.count ?? 0
    });
  })
);

adminRouter.get(
  "/users",
  requirePermission("users:read"),
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("profiles")
      .select("id, full_name, email, account_status, created_at, user_roles(roles(name))")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new ApiError(500, "DB_ERROR", "Could not fetch users.");
    return sendOk(res, { users: data ?? [] });
  })
);

adminRouter.patch(
  "/users/:id/status",
  requirePermission("users:manage"),
  asyncRoute(async (req, res) => {
    const targetUserId = requireUuidParam(req.params.id, "userId");
    const { status } = parseOrThrow(userStatusPatchSchema, req.body);
    if (targetUserId === req.auth!.userId) {
      throw new ApiError(400, "SELF_ACTION_BLOCKED", "You cannot suspend or alter your own account status.");
    }
    const admin = createAdminSupabaseClient();
    const { error } = await admin.from("profiles").update({ account_status: status }).eq("id", targetUserId);
    if (error) throw new ApiError(400, "UPDATE_ERROR", "Could not update account status.");
    invalidateAuthCacheForUser(targetUserId);
    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: status === "suspended" ? "user.suspend" : "user.reactivate",
      targetType: "user",
      targetId: targetUserId
    });
    return sendOk(res, { userId: targetUserId, status });
  })
);

adminRouter.post(
  "/vocabulary",
  requirePermission("vocabulary:write"),
  asyncRoute(async (req, res) => {
    const body = parseOrThrow(vocabWriteSchema, req.body);
    const slug =
      body.slug ||
      body.word
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("vocabulary_words")
      .insert({
        word: body.word,
        slug,
        definition: body.definition,
        detailed_definition: body.detailedDefinition,
        explanation: body.explanation,
        pronunciation: body.pronunciation,
        part_of_speech: body.partOfSpeech,
        example_sentence: body.exampleSentence,
        extra_examples: body.extraExamples,
        synonyms: body.synonyms,
        antonyms: body.antonyms,
        difficulty: body.difficulty,
        status: body.status,
        category_id: body.categoryId,
        created_by: req.auth!.userId
      })
      .select("id, word, slug")
      .single();
    if (error) throw new ApiError(400, "VOCAB_CREATE_ERROR", error.message);
    invalidateVocabRagCache();
    void redisDelKeys("catalog:published-words", "catalog:visible-categories");
    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "vocabulary.create",
      targetType: "vocabulary_word",
      targetId: String(data.id),
      metadata: { word: data.word }
    });
    return sendOk(res, { word: data }, 201);
  })
);

adminRouter.patch(
  "/vocabulary/:id",
  requirePermission("vocabulary:write"),
  asyncRoute(async (req, res) => {
    const id = requireUuidParam(req.params.id, "id");
    const body = parseOrThrow(vocabWriteSchema.partial(), req.body);
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const updates: Record<string, unknown> = {};
    if (body.word !== undefined) updates.word = body.word;
    if (body.slug !== undefined) updates.slug = body.slug;
    if (body.definition !== undefined) updates.definition = body.definition;
    if (body.detailedDefinition !== undefined) updates.detailed_definition = body.detailedDefinition;
    if (body.explanation !== undefined) updates.explanation = body.explanation;
    if (body.pronunciation !== undefined) updates.pronunciation = body.pronunciation;
    if (body.partOfSpeech !== undefined) updates.part_of_speech = body.partOfSpeech;
    if (body.exampleSentence !== undefined) updates.example_sentence = body.exampleSentence;
    if (body.extraExamples !== undefined) updates.extra_examples = body.extraExamples;
    if (body.synonyms !== undefined) updates.synonyms = body.synonyms;
    if (body.antonyms !== undefined) updates.antonyms = body.antonyms;
    if (body.difficulty !== undefined) updates.difficulty = body.difficulty;
    if (body.status !== undefined) updates.status = body.status;
    if (body.categoryId !== undefined) updates.category_id = body.categoryId;

    const { data, error } = await sb
      .from("vocabulary_words")
      .update(updates)
      .eq("id", id)
      .select("id, word, slug")
      .single();
    if (error) throw new ApiError(400, "VOCAB_UPDATE_ERROR", error.message);
    invalidateVocabRagCache();
    void redisDelKeys("catalog:published-words", "catalog:visible-categories");
    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "vocabulary.update",
      targetType: "vocabulary_word",
      targetId: id
    });
    return sendOk(res, { word: data });
  })
);

adminRouter.delete(
  "/vocabulary/:id",
  requirePermission("vocabulary:delete"),
  asyncRoute(async (req, res) => {
    const id = requireUuidParam(req.params.id, "id");
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { error } = await sb.from("vocabulary_words").delete().eq("id", id);
    if (error) throw new ApiError(400, "VOCAB_DELETE_ERROR", error.message);
    invalidateVocabRagCache();
    void redisDelKeys("catalog:published-words", "catalog:visible-categories");
    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "vocabulary.delete",
      targetType: "vocabulary_word",
      targetId: id
    });
    return sendOk(res, { deleted: true });
  })
);

adminRouter.post(
  "/categories",
  requirePermission("categories:manage"),
  asyncRoute(async (req, res) => {
    const body = parseOrThrow(categoryWriteSchema, req.body);
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("vocabulary_categories")
      .insert({
        name: body.name,
        slug: body.slug,
        description: body.description,
        icon: body.icon,
        color: body.color,
        display_order: body.displayOrder,
        is_visible: body.isVisible
      })
      .select("id, name, slug")
      .single();
    if (error) throw new ApiError(400, "CATEGORY_CREATE_ERROR", error.message);
    void redisDelKeys("catalog:visible-categories");
    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "category.create",
      targetType: "vocabulary_category",
      targetId: String(data.id),
      metadata: { name: data.name }
    });
    return sendOk(res, { category: data }, 201);
  })
);

adminRouter.get(
  "/feedback",
  requirePermission("feedback:manage"),
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("feedback")
      .select("id, user_id, subject, message, status, internal_notes, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new ApiError(500, "DB_ERROR", "Could not fetch feedback.");
    return sendOk(res, { feedback: data ?? [] });
  })
);

adminRouter.patch(
  "/feedback/:id",
  requirePermission("feedback:manage"),
  asyncRoute(async (req, res) => {
    const id = requireUuidParam(req.params.id, "id");
    const body = parseOrThrow(feedbackAdminPatchSchema, req.body);
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { error } = await sb
      .from("feedback")
      .update({ status: body.status, internal_notes: body.internalNotes })
      .eq("id", id);
    if (error) throw new ApiError(400, "FEEDBACK_UPDATE_ERROR", error.message);
    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "feedback.update",
      targetType: "feedback",
      targetId: id,
      metadata: { status: body.status }
    });
    return sendOk(res, { updated: true });
  })
);
