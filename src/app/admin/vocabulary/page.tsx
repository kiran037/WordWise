import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { requirePermission } from "@/lib/permissions/rbac";
import { listAdminVocabulary } from "@/services/admin.service";
import { Badge, Card, difficultyBadgeVariant } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { CsvImportPanel, WordRowActions } from "@/features/admin/admin-clients";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminVocabularyPage() {
  await requirePermission("vocabulary:write");
  const words = await listAdminVocabulary();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Vocabulary CMS</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {words.length} total entries (published, draft, and archived).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/admin/vocabulary/export" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
          <Link href="/admin/vocabulary/new" className={cn(buttonVariants({ size: "sm" }))}>
            <Plus className="h-3.5 w-3.5" /> Add Word
          </Link>
        </div>
      </div>

      <CsvImportPanel />

      <Card className="overflow-x-auto p-4">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-muted-foreground">
            <tr>
              <th className="py-2 pr-4">Word</th>
              <th className="py-2 pr-4">Category</th>
              <th className="py-2 pr-4">Difficulty</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {words.map((w) => (
              <tr key={w.id}>
                <td className="py-3 pr-4">
                  <Link href={`/admin/vocabulary/${w.id}/edit`} className="font-semibold hover:text-primary">
                    {w.word}
                  </Link>
                  <p className="line-clamp-1 max-w-xs text-xs text-muted-foreground">{w.definition}</p>
                </td>
                <td className="py-3 pr-4 text-xs text-muted-foreground">{w.categoryName}</td>
                <td className="py-3 pr-4">
                  <Badge variant={difficultyBadgeVariant(w.difficulty)}>{w.difficulty}</Badge>
                </td>
                <td className="py-3 pr-4">
                  <Badge variant={w.status === "published" ? "success" : "warning"}>{w.status}</Badge>
                </td>
                <td className="py-3">
                  <WordRowActions wordId={w.id} status={w.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
