import Link from "next/link";
import { requireAuth } from "@/lib/permissions/rbac";
import {
  getVisibleCategoriesWithProgress,
  listPublishedVocabulary
} from "@/services/vocabulary.service";
import { LearnSessionPlayer } from "@/features/student/learn-player";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LearnPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const auth = await requireAuth();
  const params = await searchParams;
  const [categories, { items }] = await Promise.all([
    getVisibleCategoriesWithProgress(auth.userId),
    listPublishedVocabulary(auth.userId, {
      categorySlug: params.category || undefined,
      status: "all",
      pageSize: 48
    })
  ]);

  const activeCategory = categories.find((c) => c.slug === params.category);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Focused Learn Mode</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Flip through vocabulary cards, listen to pronunciation, and mark mastered words.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Link
            href="/learn"
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold",
              !params.category
                ? "border-primary bg-secondary text-secondary-foreground"
                : "border-input bg-card text-muted-foreground"
            )}
          >
            All Words
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/learn?category=${c.slug}`}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold",
                params.category === c.slug
                  ? "border-primary bg-secondary text-secondary-foreground"
                  : "border-input bg-card text-muted-foreground"
              )}
            >
              {c.name}
            </Link>
          ))}
        </div>
      </div>

      <LearnSessionPlayer words={items} categoryName={activeCategory?.name ?? "All Published Words"} />
    </div>
  );
}
