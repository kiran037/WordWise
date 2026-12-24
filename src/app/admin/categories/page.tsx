import { requirePermission } from "@/lib/permissions/rbac";
import { listAdminCategories } from "@/services/admin.service";
import { CategoryManagerClient } from "@/features/admin/admin-clients";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requirePermission("categories:manage");
  const categories = await listAdminCategories();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Category Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Non-empty categories are protected from accidental deletion.
        </p>
      </div>
      <CategoryManagerClient categories={categories} />
    </div>
  );
}
