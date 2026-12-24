import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listAdminCategories } from "@/services/admin.service";
import { VocabularyForm } from "@/features/admin/admin-clients";
import type { VocabularyWordRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function EditVocabularyPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("vocabulary:write");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const [{ data: word }, categories] = await Promise.all([
    supabase.from("vocabulary_words").select("*").eq("id", id).maybeSingle(),
    listAdminCategories()
  ]);

  if (!word) notFound();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Edit &ldquo;{word.word}&rdquo;</h1>
      <VocabularyForm categories={categories} initial={word as VocabularyWordRow} />
    </div>
  );
}
