import Link from "next/link";
import { Bookmark, Brain, Search } from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import {
  getVisibleCategoriesWithProgress,
  listPublishedVocabulary
} from "@/services/vocabulary.service";
import { Badge, Card, EmptyState, Input, Select, difficultyBadgeVariant } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { BookmarkToggleButton, LearnToggleButton } from "@/features/student/word-actions";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function BookmarksPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const auth = await requireAuth();
  const params = await searchParams;
  const [{ items }, categories] = await Promise.all([
    listPublishedVocabulary(auth.userId, {
      status: "bookmarked",
      search: params.q,
      categorySlug: params.category || undefined,
      pageSize: 48
    }),
    getVisibleCategoriesWithProgress(auth.userId)
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Bookmarked Words</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length} saved words synced to your Supabase account.
          </p>
        </div>
        {items.length >= 1 ? (
          <Link href="/quiz?source=bookmarks" className={cn(buttonVariants())}>
            <Brain className="h-4 w-4" /> Quiz Bookmarked Words
          </Link>
        ) : null}
      </div>

      <Card className="p-4">
        <form method="GET" action="/bookmarks" className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input name="q" defaultValue={params.q ?? ""} placeholder="Search bookmarks..." className="pl-9" />
          </div>
          <Select name="category" defaultValue={params.category ?? ""}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
          <button type="submit" className={cn(buttonVariants(), "w-fit")}>
            Filter
          </button>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-5 w-5" />}
          title="No bookmarks yet"
          description="Save words while browsing the vocabulary library to revise them quickly here."
          action={
            <Link href="/vocabulary" className={cn(buttonVariants({ size: "sm" }))}>
              Browse Vocabulary
            </Link>
          }
        />
      ) : (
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
                    <BookmarkToggleButton wordId={w.id} initialBookmarked={true} compact />
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{w.definition}</p>
              </div>
              <div className="flex items-center justify-between border-t pt-2.5 text-xs">
                <span className="text-muted-foreground">{w.category?.name}</span>
                <Badge variant={difficultyBadgeVariant(w.difficulty)}>{w.difficulty}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
