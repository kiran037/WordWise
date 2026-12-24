import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import { getVisibleCategoriesWithProgress } from "@/services/vocabulary.service";
import { Card, EmptyState, ProgressBar } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const auth = await requireAuth();
  const categories = await getVisibleCategoriesWithProgress(auth.userId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Vocabulary Categories</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Explore structured topics and track your mastery progress inside each collection.
        </p>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No categories available"
          description="Administrators can create and publish vocabulary categories from the admin panel."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const pct = cat.wordCount > 0 ? Math.round((cat.learnedCount / cat.wordCount) * 100) : 0;
            return (
              <Link key={cat.id} href={`/categories/${cat.slug}`}>
                <Card className="h-full p-5 transition-colors hover:border-primary/40">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: cat.color || "#4f46e5" }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                      {cat.wordCount} words
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-bold">{cat.name}</h2>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{cat.description}</p>
                  <div className="mt-5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span>Progress</span>
                      <span className="tabular-nums text-primary">{pct}%</span>
                    </div>
                    <ProgressBar value={pct} label={`${cat.name} mastery`} />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
