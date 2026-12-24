import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import {
  getVisibleCategoriesWithProgress,
  listPublishedVocabulary
} from "@/services/vocabulary.service";
import { Badge, Card, ProgressBar, difficultyBadgeVariant } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { BookmarkToggleButton, LearnToggleButton } from "@/features/student/word-actions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CategoryDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const auth = await requireAuth();
  const { slug } = await params;
  const categories = await getVisibleCategoriesWithProgress(auth.userId);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const { items } = await listPublishedVocabulary(auth.userId, {
    categorySlug: slug,
    pageSize: 48
  });
  const pct =
    category.wordCount > 0 ? Math.round((category.learnedCount / category.wordCount) * 100) : 0;

  return (
    <div className="space-y-6">
      <Link
        href="/categories"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All Categories
      </Link>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <h1 className="text-2xl font-extrabold tracking-tight">{category.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{category.description}</p>
            <div className="mt-4 max-w-sm space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span>
                  {category.learnedCount}/{category.wordCount} learned
                </span>
                <span className="text-primary">{pct}%</span>
              </div>
              <ProgressBar value={pct} />
            </div>
          </div>
          <Link href={`/learn?category=${category.slug}`} className={cn(buttonVariants())}>
            <GraduationCap className="h-4 w-4" /> Start Learning
          </Link>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((w) => (
          <Card key={w.id} className="flex flex-col justify-between gap-3 p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/vocabulary/${w.slug ?? w.word.toLowerCase()}`}
                    className="text-lg font-bold hover:text-primary"
                  >
                    {w.word}
                  </Link>
                  <p className="text-xs font-medium text-primary">{w.part_of_speech}</p>
                </div>
                <div className="flex gap-1">
                  <LearnToggleButton wordId={w.id} initialLearned={w.isLearned} compact />
                  <BookmarkToggleButton wordId={w.id} initialBookmarked={w.isBookmarked} compact />
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{w.definition}</p>
            </div>
            <div className="flex justify-end border-t pt-2.5">
              <Badge variant={difficultyBadgeVariant(w.difficulty)}>{w.difficulty}</Badge>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
