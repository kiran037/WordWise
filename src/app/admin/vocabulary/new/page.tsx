import { requirePermission } from "@/lib/permissions/rbac";
import { listAdminCategories } from "@/services/admin.service";
import { VocabularyForm } from "@/features/admin/admin-clients";

export const dynamic = "force-dynamic";

export default async function NewVocabularyPage() {
  await requirePermission("vocabulary:write");
  const categories = await listAdminCategories();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Add Vocabulary Word</h1>
      <VocabularyForm categories={categories} />
    </div>
  );
}
