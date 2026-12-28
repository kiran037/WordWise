import Link from "next/link";
import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getVisibleCategoriesWithProgress,
  listPublishedVocabulary
} from "@/services/vocabulary.service";
import { LearnSessionPlayer } from "@/features/student/learn-player";
import { PageHeader } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LearnPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const auth = await requireAuth();
  const [params, supabase] = await Promise.all([searchParams, createSupabaseServerClient()]);
  const [categories, { items }, { data: settings }] = await Promise.all([
    getVisibleCategoriesWithProgress(auth.userId),
    listPublishedVocabulary(auth.userId, {
      categorySlug: params.category || undefined,
      status: "all",
      pageSize: 48
    }),
    supabase
      .from("user_settings")
      .select("pronunciation_accent, pronunciation_rate")
      .eq("user_id", auth.userId)
      .maybeSingle()
  ]);

  const populatedCategories = categories.filter((c) => c.wordCount > 0);
  const activeCategory = populatedCategories.find((c) => c.slug === params.category);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Flashcards"
        description="Tap or press Space to flip. Swipe or use arrow keys to move."
      />

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <Link
          href="/learn"
          className={cn(
            "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
            !params.category
              ? "border-primary bg-secondary text-secondary-foreground"
              : "border-input bg-card text-muted-foreground hover:text-foreground"
          )}
        >
          All Words
        </Link>
        {populatedCategories.map((c) => (
          <Link
            key={c.id}
            href={`/learn?category=${c.slug}`}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              params.category === c.slug
                ? "border-primary bg-secondary text-secondary-foreground"
                : "border-input bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {c.name}
          </Link>
        ))}
      </div>

      <LearnSessionPlayer
        words={items}
        categoryName={activeCategory?.name ?? "All Published Words"}
        pronunciationAccent={String(settings?.pronunciation_accent ?? "en-US")}
        pronunciationRate={Number(settings?.pronunciation_rate ?? 1.0)}
      />
    </div>
  );
}
