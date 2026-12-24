"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAdminAuditLog } from "@/services/audit.service";
import { slugifyText } from "@/lib/utils/learning";
import type { ActionResult } from "@/app/actions/student";

export async function updateAiFeatureConfigAction(input: {
  featureKey: string;
  enabled: boolean;
  dailyLimitPerUser: number;
  maxInputChars: number;
}): Promise<ActionResult> {
  try {
    const auth = await requirePermission("platform:settings");
    if (input.dailyLimitPerUser < 1 || input.dailyLimitPerUser > 1000) {
      return { ok: false, error: "Daily limit must be between 1 and 1000." };
    }
    if (input.maxInputChars < 100 || input.maxInputChars > 20000) {
      return { ok: false, error: "Max input chars must be between 100 and 20000." };
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("ai_feature_config")
      .update({
        enabled: input.enabled,
        daily_limit_per_user: input.dailyLimitPerUser,
        max_input_chars: input.maxInputChars,
        updated_by: auth.userId
      })
      .eq("feature_key", input.featureKey);
    if (error) return { ok: false, error: error.message };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: "AI_FEATURE_CONFIG_UPDATED",
      targetType: "ai_feature_config",
      targetId: input.featureKey,
      metadata: {
        enabled: input.enabled,
        dailyLimitPerUser: input.dailyLimitPerUser,
        maxInputChars: input.maxInputChars
      }
    });
    revalidatePath("/admin/ai");
    return { ok: true, message: `Updated ${input.featureKey}.` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Update failed." };
  }
}

export async function updateGeminiModelSettingAction(modelName: string): Promise<ActionResult> {
  try {
    const auth = await requirePermission("platform:settings");
    const trimmed = modelName.trim();
    if (!/^[a-z0-9._-]+$/i.test(trimmed) || trimmed.length < 4) {
      return { ok: false, error: "Enter a valid Gemini model identifier." };
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("platform_settings").upsert(
      {
        key: "gemini_model",
        value: trimmed,
        description: "Active Google Gemini model identifier used by server-side AI features.",
        updated_by: auth.userId
      },
      { onConflict: "key" }
    );
    if (error) return { ok: false, error: error.message };

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: "AI_MODEL_UPDATED",
      targetType: "platform_setting",
      targetId: "gemini_model",
      metadata: { model: trimmed }
    });
    revalidatePath("/admin/ai");
    return { ok: true, message: `Active Gemini model set to "${trimmed}".` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Model update failed." };
  }
}

export async function reviewAiDraftWordAction(
  draftId: string,
  decision: "approved" | "rejected",
  categoryId?: string
): Promise<ActionResult> {
  try {
    const auth = await requirePermission("vocabulary:write");
    const supabase = await createSupabaseServerClient();
    const { data: draft } = await supabase
      .from("ai_generated_content")
      .select("*")
      .eq("id", draftId)
      .single();
    if (!draft) return { ok: false, error: "Draft not found." };

    if (decision === "approved") {
      if (!categoryId) return { ok: false, error: "Select a category to publish this word." };
      const c = draft.content as {
        word: string;
        meaning: string;
        pronunciation?: string;
        partOfSpeech?: string;
        exampleSentence: string;
        difficulty?: "Easy" | "Medium" | "Hard";
        synonyms?: string[];
        antonyms?: string[];
      };
      const { error: insErr } = await supabase.from("vocabulary_words").insert({
        word: c.word,
        slug: slugifyText(c.word),
        definition: c.meaning,
        pronunciation: c.pronunciation ?? "",
        part_of_speech: c.partOfSpeech ?? "Noun",
        example_sentence: c.exampleSentence,
        difficulty: c.difficulty ?? "Medium",
        synonyms: c.synonyms ?? [],
        antonyms: c.antonyms ?? [],
        category_id: categoryId,
        status: "published",
        created_by: auth.userId
      });
      if (insErr) return { ok: false, error: insErr.message };
    }

    await supabase
      .from("ai_generated_content")
      .update({ review_status: decision })
      .eq("id", draftId);

    await recordAdminAuditLog({
      actorUserId: auth.userId,
      action: `AI_DRAFT_${decision.toUpperCase()}`,
      targetType: "ai_generated_content",
      targetId: draftId
    });
    revalidatePath("/admin/ai");
    revalidatePath("/vocabulary");
    return { ok: true, message: `Draft ${decision}.` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Review failed." };
  }
}
