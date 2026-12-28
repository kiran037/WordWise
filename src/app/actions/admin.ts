"use server";

import { revalidatePath } from "next/cache";
import { hasRole, requirePermission, requireRole } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAdminAuditLog } from "@/services/audit.service";
import { invalidatePublicCatalogCache } from "@/lib/cache/catalog-cache";
import { parseCsvRows, slugifyText } from "@/lib/utils/learning";
import {
  accountStatusSchema,
  categorySchema,
  feedbackUpdateSchema,
  platformSettingSchema,
  roleAssignmentSchema,
  vocabularyWordSchema
} from "@/lib/validation/schemas";
import type { ActionResult } from "@/app/actions/student";

export async function saveVocabularyWordAction(
  rawInput: unknown,
  existingId?: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const auth = await requirePermission("vocabulary:write");
    const parsed = vocabularyWordSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid vocabulary entry." };
    }
    const d = parsed.data;
    const slug = d.slug ? slugifyText(d.slug) : slugifyText(d.word);
    const supabase = await createSupabaseServerClient();

    const payload = {
      word: d.word,
      slug,
      definition: d.definition,
      explanation: d.explanation,
      pronunciation: d.pronunciation,
      part_of_speech: d.partOfSpeech,
      example_sentence: d.exampleSentence,
      extra_examples: d.extraExamples,
      synonyms: d.synonyms,
      antonyms: d.antonyms,
      image_url: d.imageUrl ?? null,
      difficulty: d.difficulty,
      status: d.status,
      category_id: d.categoryId
    };

    if (existingId) {
      const { error } = await supabase.from("vocabulary_words").update(payload).eq("id", existingId);
      if (error) return { ok: false, error: error.message };
      await recordAdminAuditLog({
        actorUserId: auth.userId,
        action: "VOCABULARY_UPDATED",
        targetType: "vocabulary_word",
        targetId: existingId,
        metadata: { word: d.word, status: d.status }
      });
      invalidatePublicCatalogCache();
      revalidatePath("/admin/vocabulary");
      revalidatePath("/vocabulary");
      return { ok: true, data: { id: existingId }, message: `Updated "${d.word}".` };
    }

    const { data, error } = await supabase
      .from("vocabulary_words")
      .insert({ ...payload, created_by: auth.userId })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: error?.message ?? "Failed to create word." };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: "VOCABULARY_CREATED",
      targetType: "vocabulary_word",
      targetId: data.id as string,
      metadata: { word: d.word, status: d.status }
    });
    invalidatePublicCatalogCache();
    revalidatePath("/admin/vocabulary");
    revalidatePath("/vocabulary");
    return { ok: true, data: { id: data.id as string }, message: `Created "${d.word}".` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Operation failed." };
  }
}

export async function updateWordStatusAction(
  wordId: string,
  status: "published" | "draft" | "archived"
): Promise<ActionResult> {
  try {
    const auth = await requirePermission("vocabulary:write");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("vocabulary_words").update({ status }).eq("id", wordId);
    if (error) return { ok: false, error: error.message };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: `VOCABULARY_STATUS_${status.toUpperCase()}`,
      targetType: "vocabulary_word",
      targetId: wordId,
      metadata: { status }
    });
    invalidatePublicCatalogCache();
    revalidatePath("/admin/vocabulary");
    revalidatePath("/vocabulary");
    return { ok: true, message: `Word status updated to ${status}.` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Status update failed." };
  }
}

export async function deleteVocabularyWordAction(wordId: string): Promise<ActionResult> {
  try {
    const auth = await requirePermission("vocabulary:write");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("vocabulary_words").delete().eq("id", wordId);
    if (error) return { ok: false, error: error.message };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: "VOCABULARY_DELETED",
      targetType: "vocabulary_word",
      targetId: wordId
    });
    invalidatePublicCatalogCache();
    revalidatePath("/admin/vocabulary");
    revalidatePath("/vocabulary");
    return { ok: true, message: "Vocabulary word deleted." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Delete failed." };
  }
}

export async function bulkImportVocabularyAction(csvText: string): Promise<
  ActionResult<{ imported: number; skipped: number; errors: string[] }>
> {
  try {
    const auth = await requirePermission("vocabulary:write");
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      return { ok: false, error: "CSV must include a header row and at least one data row." };
    }
    const headers = (rows[0] ?? []).map((h) => h.toLowerCase().trim());
    const idx = (name: string) => headers.indexOf(name);
    const requiredCols = ["word", "definition", "part_of_speech", "example_sentence", "difficulty", "category"];
    for (const col of requiredCols) {
      if (idx(col) === -1) return { ok: false, error: `Missing required CSV column: ${col}` };
    }

    const supabase = await createSupabaseServerClient();
    const [{ data: categories }, { data: existingWords }] = await Promise.all([
      supabase.from("vocabulary_categories").select("id, name, slug"),
      supabase.from("vocabulary_words").select("word")
    ]);

    const catByKey = new Map<string, string>();
    for (const c of categories ?? []) {
      catByKey.set(String(c.name).toLowerCase(), c.id as string);
      catByKey.set(String(c.slug).toLowerCase(), c.id as string);
    }
    const existingSet = new Set((existingWords ?? []).map((w) => String(w.word).toLowerCase()));

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i] ?? [];
      const word = r[idx("word")] ?? "";
      const categoryRaw = (r[idx("category")] ?? "").toLowerCase();
      const catId = catByKey.get(categoryRaw) ?? catByKey.get(slugifyText(categoryRaw));

      if (!word || !catId) {
        errors.push(`Row ${i + 1}: Invalid word or unknown category "${r[idx("category")] ?? ""}".`);
        continue;
      }
      if (existingSet.has(word.toLowerCase())) {
        skipped++;
        continue;
      }

      const splitList = (col: string) => {
        const ci = idx(col);
        return ci >= 0 && r[ci]
          ? r[ci]!.split("|").map((s) => s.trim()).filter(Boolean)
          : [];
      };

      const candidate = vocabularyWordSchema.safeParse({
        word,
        definition: r[idx("definition")] ?? "",
        explanation: idx("explanation") >= 0 ? r[idx("explanation")] ?? "" : "",
        pronunciation: idx("pronunciation") >= 0 ? r[idx("pronunciation")] ?? "" : "",
        partOfSpeech: r[idx("part_of_speech")] ?? "",
        exampleSentence: r[idx("example_sentence")] ?? "",
        difficulty: r[idx("difficulty")] ?? "Medium",
        status: "published",
        categoryId: catId,
        synonyms: splitList("synonyms"),
        antonyms: splitList("antonyms")
      });

      if (!candidate.success) {
        errors.push(`Row ${i + 1} (${word}): ${candidate.error.issues[0]?.message ?? "Validation failed."}`);
        continue;
      }

      const d = candidate.data;
      const { error } = await supabase.from("vocabulary_words").insert({
        word: d.word,
        slug: slugifyText(d.word),
        definition: d.definition,
        explanation: d.explanation,
        pronunciation: d.pronunciation,
        part_of_speech: d.partOfSpeech,
        example_sentence: d.exampleSentence,
        difficulty: d.difficulty,
        status: d.status,
        category_id: d.categoryId,
        synonyms: d.synonyms,
        antonyms: d.antonyms,
        created_by: auth.userId
      });

      if (error) {
        errors.push(`Row ${i + 1} (${word}): ${error.message}`);
      } else {
        existingSet.add(word.toLowerCase());
        imported++;
      }
    }

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: "VOCABULARY_BULK_IMPORT",
      targetType: "vocabulary_word",
      targetId: "csv_import",
      metadata: { imported, skipped, errorCount: errors.length }
    });
    invalidatePublicCatalogCache();
    revalidatePath("/admin/vocabulary");
    revalidatePath("/vocabulary");
    return { ok: true, data: { imported, skipped, errors } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "CSV import failed." };
  }
}

export async function saveCategoryAction(
  rawInput: unknown,
  existingId?: string
): Promise<ActionResult> {
  try {
    const auth = await requirePermission("categories:manage");
    const parsed = categorySchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid category data." };
    }
    const d = parsed.data;
    const supabase = await createSupabaseServerClient();
    const payload = {
      name: d.name,
      slug: d.slug,
      description: d.description,
      icon: d.icon,
      color: d.color,
      is_visible: d.isVisible
    };

    if (existingId) {
      const { error } = await supabase
        .from("vocabulary_categories")
        .update(payload)
        .eq("id", existingId);
      if (error) return { ok: false, error: error.message };
      await recordAdminAuditLog({
        actorUserId: auth.userId,
        action: "CATEGORY_UPDATED",
        targetType: "vocabulary_category",
        targetId: existingId,
        metadata: { name: d.name }
      });
    } else {
      const { data, error } = await supabase
        .from("vocabulary_categories")
        .insert(payload)
        .select("id")
        .single();
      if (error || !data) return { ok: false, error: error?.message ?? "Create failed." };
      await recordAdminAuditLog({
        actorUserId: auth.userId,
        action: "CATEGORY_CREATED",
        targetType: "vocabulary_category",
        targetId: data.id as string,
        metadata: { name: d.name }
      });
    }
    invalidatePublicCatalogCache();
    revalidatePath("/admin/categories");
    revalidatePath("/categories");
    return { ok: true, message: existingId ? "Category updated." : "Category created." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Operation failed." };
  }
}

export async function deleteCategoryAction(categoryId: string): Promise<ActionResult> {
  try {
    const auth = await requirePermission("categories:manage");
    const supabase = await createSupabaseServerClient();
    const { count } = await supabase
      .from("vocabulary_words")
      .select("id", { count: "exact", head: true })
      .eq("category_id", categoryId);
    if ((count ?? 0) > 0) {
      return {
        ok: false,
        error: `Cannot delete category containing ${count} words. Move or delete those words first.`
      };
    }
    const { error } = await supabase.from("vocabulary_categories").delete().eq("id", categoryId);
    if (error) return { ok: false, error: error.message };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: "CATEGORY_DELETED",
      targetType: "vocabulary_category",
      targetId: categoryId
    });
    invalidatePublicCatalogCache();
    revalidatePath("/admin/categories");
    return { ok: true, message: "Category deleted." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Delete failed." };
  }
}

export async function updateFeedbackAction(rawInput: unknown): Promise<ActionResult> {
  try {
    const auth = await requirePermission("feedback:manage");
    const parsed = feedbackUpdateSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid feedback update." };
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("feedback")
      .update({ status: parsed.data.status, internal_notes: parsed.data.internalNotes })
      .eq("id", parsed.data.feedbackId);
    if (error) return { ok: false, error: error.message };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: "FEEDBACK_UPDATED",
      targetType: "feedback",
      targetId: parsed.data.feedbackId,
      metadata: { status: parsed.data.status }
    });
    revalidatePath("/admin/feedback");
    return { ok: true, message: "Feedback updated." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Update failed." };
  }
}

export async function updateUserStatusAction(rawInput: unknown): Promise<ActionResult> {
  try {
    const auth = await requirePermission("users:manage");
    const parsed = accountStatusSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Invalid account status update." };
    }
    if (parsed.data.targetUserId === auth.userId) {
      return { ok: false, error: "You cannot suspend or alter your own account status." };
    }

    const supabase = await createSupabaseServerClient();
    // Prevent ordinary Admins from suspending a Super Admin
    const { data: targetRoles } = await supabase
      .from("user_roles")
      .select("roles(name)")
      .eq("user_id", parsed.data.targetUserId);
    const targetIsSuperAdmin = (targetRoles ?? []).some((r) => {
      const rel = r.roles as { name?: string } | { name?: string }[] | null;
      return (Array.isArray(rel) ? rel[0]?.name : rel?.name) === "super_admin";
    });
    if (targetIsSuperAdmin && !hasRole(auth, "super_admin")) {
      return { ok: false, error: "Only a Super Admin can change a Super Admin's status." };
    }

    const { error } = await supabase
      .from("profiles")
      .update({ account_status: parsed.data.status })
      .eq("id", parsed.data.targetUserId);
    if (error) return { ok: false, error: error.message };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: parsed.data.status === "suspended" ? "USER_SUSPENDED" : "USER_REACTIVATED",
      targetType: "user",
      targetId: parsed.data.targetUserId,
      metadata: { status: parsed.data.status }
    });
    revalidatePath("/admin/users");
    return { ok: true, message: `Account marked as ${parsed.data.status}.` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Status update failed." };
  }
}

export async function assignUserRoleAction(
  rawInput: unknown,
  action: "grant" | "revoke"
): Promise<ActionResult> {
  try {
    const auth = await requireRole("super_admin");
    const parsed = roleAssignmentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Invalid role assignment request." };
    }
    if (parsed.data.targetUserId === auth.userId && parsed.data.roleName === "super_admin" && action === "revoke") {
      return { ok: false, error: "You cannot revoke your own Super Admin role." };
    }

    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase
      .from("roles")
      .select("id, name")
      .eq("name", parsed.data.roleName)
      .single();
    if (!role) return { ok: false, error: "Role not found." };

    if (action === "grant") {
      const { error } = await supabase.from("user_roles").upsert(
        { user_id: parsed.data.targetUserId, role_id: role.id, assigned_by: auth.userId },
        { onConflict: "user_id,role_id" }
      );
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", parsed.data.targetUserId)
        .eq("role_id", role.id);
      if (error) return { ok: false, error: error.message };
    }

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: action === "grant" ? "ROLE_GRANTED" : "ROLE_REVOKED",
      targetType: "user_role",
      targetId: parsed.data.targetUserId,
      metadata: { role: parsed.data.roleName }
    });
    revalidatePath("/admin/users");
    revalidatePath("/admin/administrators");
    revalidatePath("/admin/roles");
    return {
      ok: true,
      message: `${action === "grant" ? "Granted" : "Revoked"} '${parsed.data.roleName}' role.`
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Role update failed." };
  }
}

export async function toggleRolePermissionAction(
  roleId: string,
  permissionId: string,
  enabled: boolean
): Promise<ActionResult> {
  try {
    const auth = await requireRole("super_admin");
    const supabase = await createSupabaseServerClient();
    if (enabled) {
      const { error } = await supabase
        .from("role_permissions")
        .upsert({ role_id: roleId, permission_id: permissionId }, { onConflict: "role_id,permission_id" });
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase
        .from("role_permissions")
        .delete()
        .eq("role_id", roleId)
        .eq("permission_id", permissionId);
      if (error) return { ok: false, error: error.message };
    }

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: enabled ? "PERMISSION_GRANTED" : "PERMISSION_REVOKED",
      targetType: "role_permission",
      targetId: roleId,
      metadata: { permissionId, enabled }
    });
    revalidatePath("/admin/permissions");
    revalidatePath("/admin/roles");
    return { ok: true, message: "Permission updated." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Permission update failed." };
  }
}

export async function savePlatformSettingAction(rawInput: unknown): Promise<ActionResult> {
  try {
    const auth = await requirePermission("platform:settings");
    const parsed = platformSettingSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Invalid platform setting." };
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("platform_settings").upsert(
      {
        key: parsed.data.key,
        value: parsed.data.value,
        updated_by: auth.userId
      },
      { onConflict: "key" }
    );
    if (error) return { ok: false, error: error.message };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: "PLATFORM_SETTING_UPDATED",
      targetType: "platform_setting",
      targetId: parsed.data.key,
      metadata: { value: parsed.data.value }
    });
    revalidatePath("/admin/platform-settings");
    return { ok: true, message: `Saved "${parsed.data.key}".` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to save setting." };
  }
}
