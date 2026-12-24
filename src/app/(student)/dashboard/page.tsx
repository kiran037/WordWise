import type { ComponentProps } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  Target
} from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStudentDashboardData } from "@/services/student.service";
import { buttonVariants } from "@/components/ui/button";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ProgressBar,
  difficultyBadgeVariant
} from "@/components/ui/primitives";
import { ActivityBarChart, MasteryRing } from "@/components/shared/svg-charts";
import { SpeakButton } from "@/components/shared/speak-button";
import { BookmarkToggleButton, LearnToggleButton } from "@/features/student/word-actions";
import { LegacyMigrationCard } from "@/features/student/legacy-migration-banner";
import { AiInsightsCard } from "@/features/ai/ai-insights-card";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const auth = await requireAuth();
  const [data, supabase] = await Promise.all([
    getStudentDashboardData(auth.userId),
    createSupabaseServerClient()
  ]);
  const { data: savedInsightRow } = await supabase
    .from("ai_learning_recommendations")
    .select("insights")
    .eq("user_id", auth.userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const initialInsights = (savedInsightRow?.insights ?? null) as ComponentProps<
    typeof AiInsightsCard
  >["initial"];
  const masteryPct =
    data.totalWords > 0 ? Math.round((data.learnedCount / data.totalWords) * 100) : 0;
  const dailyPct =
    data.dailyGoal > 0 ? Math.min(100, Math.round((data.learnedToday / data.dailyGoal) * 100)) : 0;
  const studyMinutes = Math.round(data.totalStudySeconds / 60);

  return (
    <div className="space-y-6">
      <LegacyMigrationCard />
      <AiInsightsCard initial={initialInsights} />

      {/* Hero Row */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card className="flex flex-col justify-between gap-6 p-6 sm:p-7">
          <div>
            <Badge variant="primary">
              <Sparkles className="h-3 w-3" />{" "}
              {new Date().toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric"
              })}
            </Badge>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Welcome back, {auth.fullName || "Learner"}
            </h1>
            <p className="mt-2 max-w-lg text-sm text-muted-foreground">
              Every statistic on this dashboard is powered directly by your Supabase learning
              history—stay consistent toward your daily goal of {data.dailyGoal} words.
            </p>
            <div className="mt-4 max-w-sm space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Daily Goal Progress</span>
                <span className="tabular-nums text-primary">
                  {data.learnedToday}/{data.dailyGoal} today
                </span>
              </div>
              <ProgressBar value={dailyPct} label="Daily learning goal progress" />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/learn" className={cn(buttonVariants())}>
              <BookOpen className="h-4 w-4" /> Start Learning
            </Link>
            <Link href="/quiz" className={cn(buttonVariants({ variant: "outline" }))}>
              <Brain className="h-4 w-4" /> Take a Quiz
            </Link>
          </div>
        </Card>

        {/* Word of the Day */}
        <Card className="flex flex-col justify-between bg-surface p-6">
          {data.wordOfTheDay ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                    <Sparkles className="h-3.5 w-3.5" /> Word of the Day
                  </span>
                  <Badge variant={difficultyBadgeVariant(data.wordOfTheDay.difficulty)}>
                    {data.wordOfTheDay.difficulty}
                  </Badge>
                </div>
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight">
                  {data.wordOfTheDay.word}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-primary">
                  {data.wordOfTheDay.pronunciation} · {data.wordOfTheDay.part_of_speech}
                </p>
                <p className="mt-3 text-sm text-foreground">{data.wordOfTheDay.definition}</p>
                <p className="mt-2 border-l-2 border-primary/40 pl-3 text-xs italic text-muted-foreground">
                  &ldquo;{data.wordOfTheDay.example_sentence}&rdquo;
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  href={`/vocabulary/${data.wordOfTheDay.slug ?? data.wordOfTheDay.word.toLowerCase()}`}
                  className={cn(buttonVariants({ size: "sm" }))}
                >
                  Details <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <SpeakButton text={data.wordOfTheDay.word} label="Listen" />
                <LearnToggleButton
                  wordId={data.wordOfTheDay.id}
                  initialLearned={data.wordOfTheDay.isLearned}
                  compact
                />
                <BookmarkToggleButton
                  wordId={data.wordOfTheDay.id}
                  initialBookmarked={data.wordOfTheDay.isBookmarked}
                  compact
                />
              </div>
            </>
          ) : (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="No published words yet"
              description="Ask an administrator to publish vocabulary words."
            />
          )}
        </Card>
      </div>

      {/* Live Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Available Words",
            val: data.totalWords,
            sub: `${data.categories.length} active categories`,
            icon: BookOpen
          },
          {
            label: "Words Learned",
            val: data.learnedCount,
            sub: `${Math.max(0, data.totalWords - data.learnedCount)} remaining`,
            icon: CheckCircle2
          },
          {
            label: "Current Streak",
            val: `${data.currentStreak}d`,
            sub: data.currentStreak > 0 ? "Consecutive active days" : "Learn a word to start",
            icon: Flame
          },
          {
            label: "Quiz Accuracy",
            val: data.quizzesCompleted > 0 ? `${data.averageAccuracy}%` : "—",
            sub:
              data.quizzesCompleted > 0
                ? `${data.quizzesCompleted} quizzes · ${studyMinutes}m study`
                : `${data.bookmarkedCount} bookmarked`,
            icon: Target
          }
        ].map(({ label, val, sub, icon: Icon }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">{label}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-primary">
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold tabular-nums">{val}</p>
            <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
          </Card>
        ))}
      </div>

      {/* Middle Analytics Row */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Weekly Learning Progress</CardTitle>
              <CardDescription>Real actions recorded in the past 7 days</CardDescription>
            </div>
            <Link href="/progress" className="text-xs font-semibold text-primary hover:underline">
              Full Report
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-5 border-b pb-4">
              <MasteryRing percentage={masteryPct} />
              <div className="min-w-0 flex-1 space-y-2 text-xs">
                <p className="font-semibold">
                  {data.learnedCount} of {data.totalWords} published words mastered
                </p>
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <Bookmark className="h-3.5 w-3.5 text-amber-500" /> {data.bookmarkedCount} saved
                  bookmarks
                </p>
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 text-primary" /> {studyMinutes} min recorded quiz
                  study time
                </p>
              </div>
            </div>
            <ActivityBarChart data={data.weeklyActivity} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Quiz Performance</CardTitle>
              <CardDescription>Latest completed server-graded attempts</CardDescription>
            </div>
            <Link href="/quiz" className="text-xs font-semibold text-primary hover:underline">
              New Quiz
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentQuizzes.length === 0 ? (
              <EmptyState
                icon={<Brain className="h-5 w-5" />}
                title="No quiz attempts yet"
                description="Complete your first quiz to see real accuracy scores here."
                action={
                  <Link href="/quiz" className={cn(buttonVariants({ size: "sm" }))}>
                    Start Quiz
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {data.recentQuizzes.map((q) => (
                  <Link
                    key={q.id}
                    href={`/quiz/results/${q.id}`}
                    className="flex items-center justify-between rounded-xl border bg-muted/40 px-4 py-3 transition-colors hover:bg-muted"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {q.difficulty} Quiz · {q.total_questions} questions
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {q.completed_at ? new Date(q.completed_at).toLocaleString() : "In progress"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        Number(q.score_percentage) >= 80
                          ? "success"
                          : Number(q.score_percentage) >= 50
                            ? "warning"
                            : "danger"
                      }
                    >
                      {q.correct_answers}/{q.total_questions} ({Math.round(Number(q.score_percentage))}%)
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recommended Words & Categories */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recommended Words</CardTitle>
            <CardDescription>Unlearned published words to explore next</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2">
            {data.recommendedWords.map((w) => (
              <Link
                key={w.id}
                href={`/vocabulary/${w.slug ?? w.word.toLowerCase()}`}
                className="rounded-xl border bg-muted/30 p-3 transition-colors hover:border-primary/40 hover:bg-secondary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{w.word}</span>
                  <Badge variant={difficultyBadgeVariant(w.difficulty)}>{w.difficulty}</Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{w.definition}</p>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Categories</CardTitle>
              <CardDescription>Track progress by topic</CardDescription>
            </div>
            <Link href="/categories" className="text-xs font-semibold text-primary hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.categories.slice(0, 5).map((cat) => {
              const pct = cat.wordCount > 0 ? Math.round((cat.learnedCount / cat.wordCount) * 100) : 0;
              return (
                <Link key={cat.id} href={`/categories/${cat.slug}`} className="block space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold hover:text-primary">{cat.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {cat.learnedCount}/{cat.wordCount}
                    </span>
                  </div>
                  <ProgressBar value={pct} label={`${cat.name} progress`} />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
