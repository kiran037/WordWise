import Link from "next/link";
import { BookOpen, LayoutGrid, List, Search } from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import {
  getVisibleCategoriesWithProgress,
  listPublishedVocabulary
} from "@/services/vocabulary.service";
import {
  Badge,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
  difficultyBadgeVariant
} from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { BookmarkToggleButton, LearnToggleButton } from "@/features/student/word-actions";
import { cn } from "@/lib/utils";
import type { DifficultyLevel } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function VocabularyPage({
  searchParams
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    difficulty?: string;
    status?: string;
    sort?: string;
    view?: string;
    page?: string;
  }>;
}) {
  const auth = await requireAuth();
  const params = await searchParams;
  const viewMode = params.view === "list" ? "list" : "grid";
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const difficulty =
    params.difficulty === "Easy" || params.difficulty === "Medium" || params.difficulty === "Hard"
      ? (params.difficulty as DifficultyLevel)
      : undefined;
  const status =
    params.status === "learned" || params.status === "unlearned" || params.status === "bookmarked"
      ? params.status
      : "all";
  const sort =
    params.sort === "za" ||
    params.sort === "difficulty" ||
    params.sort === "newest" ||
    params.sort === "oldest"
      ? params.sort
      : "az";

  const [{ items, total, pageSize }, categories] = await Promise.all([
    listPublishedVocabulary(auth.userId, {
      search: params.q,
      categorySlug: params.category || undefined,
      difficulty,
      status,
      sort,
      page,
      pageSize: 18
    }),
    getVisibleCategoriesWithProgress(auth.userId)
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const buildUrl = (overrides: Record<string, string>) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set("q", params.q);
    if (params.category) sp.set("category", params.category);
    if (params.difficulty) sp.set("difficulty", params.difficulty);
    if (params.status) sp.set("status", params.status);
    if (params.sort) sp.set("sort", params.sort);
    if (params.view) sp.set("view", params.view);
    sp.set("page", String(page));
    for (const [k, v] of Object.entries(overrides)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    return `/vocabulary?${sp.toString()}`;
  };

  const populatedCategories = categories.filter((c) => c.wordCount > 0);
  const hasFilters = Boolean(params.q || params.category || difficulty || status !== "all" || sort !== "az");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vocabulary Library"
        description={`${total} curated words · showing ${items.length} on page ${page} of ${totalPages}.`}
        actions={
          <div className="flex items-center gap-2">
            {hasFilters ? (
              <Link
                href="/vocabulary"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              >
                Reset
              </Link>
            ) : null}
            <div className="inline-flex rounded-lg border bg-muted p-1">
              <Link
                href={buildUrl({ view: "grid", page: "1" })}
                aria-label="Grid view"
                className={cn(
                  "inline-flex h-8 w-8 items-center justify-center rounded-md",
                  viewMode === "grid" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
                )}
              >
                <LayoutGrid className="h-4 w-4" />
              </Link>
              <Link
                href={buildUrl({ view: "list", page: "1" })}
                aria-label="List view"
                className={cn(
                  "inline-flex h-8 w-8 items-center justify-center rounded-md",
                  viewMode === "list" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
                )}
              >
                <List className="h-4 w-4" />
              </Link>
            </div>
          </div>
        }
      />

      {/* Filter Form (SSR GET — shareable, fast, zero extra JS) */}
      <Card className="p-4">
        <form method="GET" action="/vocabulary" className="grid gap-3 md:grid-cols-6">
          <input type="hidden" name="view" value={viewMode} />
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search word, definition, example..."
              className="pl-9"
            />
          </div>
          <Select name="category" defaultValue={params.category ?? ""}>
            <option value="">All Categories</option>
            {populatedCategories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select name="difficulty" defaultValue={params.difficulty ?? ""}>
            <option value="">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </Select>
          <Select name="status" defaultValue={status}>
            <option value="all">All Statuses</option>
            <option value="learned">Learned</option>
            <option value="unlearned">Unlearned</option>
            <option value="bookmarked">Bookmarked</option>
          </Select>
          <div className="flex gap-2">
            <Select name="sort" defaultValue={sort}>
              <option value="az">A → Z</option>
              <option value="za">Z → A</option>
              <option value="difficulty">Difficulty</option>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </Select>
            <button type="submit" className={cn(buttonVariants(), "shrink-0")}>
              Apply
            </button>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No matching words found"
          description="Try clearing your search term or switching filters."
          action={
            <Link href="/vocabulary" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
              Reset Filters
            </Link>
          }
        />
      ) : viewMode === "list" ? (
        <div className="space-y-2.5">
          {items.map((w) => (
            <Card
              key={w.id}
              className="grid items-center gap-3 p-4 md:grid-cols-[190px_minmax(0,1fr)_auto_auto]"
            >
              <div className="min-w-0">
                <Link
                  href={`/vocabulary/${w.slug ?? w.word.toLowerCase()}`}
                  className="font-display text-2xl leading-none text-foreground transition-colors hover:text-primary"
                >
                  {w.word}
                </Link>
                <p className="text-xs font-medium text-primary">{w.part_of_speech}</p>
              </div>
              <p className="line-clamp-2 text-sm text-muted-foreground">{w.definition}</p>
              <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                {w.category ? <Badge>{w.category.name}</Badge> : null}
                <Badge variant={difficultyBadgeVariant(w.difficulty)}>{w.difficulty}</Badge>
              </div>
              <div className="flex items-center gap-1.5 md:justify-end">
                <LearnToggleButton wordId={w.id} initialLearned={w.isLearned} compact />
                <BookmarkToggleButton wordId={w.id} initialBookmarked={w.isBookmarked} compact />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((w) => (
            <Card
              key={w.id}
              className="group flex flex-col justify-between gap-3 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/vocabulary/${w.slug ?? w.word.toLowerCase()}`}
                      className="font-display text-3xl leading-none text-foreground transition-colors group-hover:text-primary"
                    >
                      {w.word}
                    </Link>
                    <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-primary">
                      {w.part_of_speech}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <LearnToggleButton wordId={w.id} initialLearned={w.isLearned} compact />
                    <BookmarkToggleButton wordId={w.id} initialBookmarked={w.isBookmarked} compact />
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{w.definition}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <span className="truncate text-xs text-muted-foreground">{w.category?.name}</span>
                <div className="flex items-center gap-1.5">
                  {w.isLearned ? <Badge variant="success">Learned</Badge> : null}
                  <Badge variant={difficultyBadgeVariant(w.difficulty)}>{w.difficulty}</Badge>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t pt-4 text-xs">
          <span className="text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Link
                href={buildUrl({ page: String(page - 1) })}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Previous
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link
                href={buildUrl({ page: String(page + 1) })}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Next
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
