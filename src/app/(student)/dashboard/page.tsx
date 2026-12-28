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
import {
  AnimatedNumber,
  FadeInItem,
  FadeInStagger,
  RadialGoalRing
} from "@/components/shared/motion";
import { TiltCard } from "@/components/shared/spatial-3d";
import { ActivityBarChart, MasteryRing } from "@/components/shared/svg-charts";
import { SpeakButton } from "@/components/shared/speak-button";
import { BookmarkToggleButton, LearnToggleButton } from "@/features/student/word-actions";
import { LegacyMigrationCard } from "@/features/student/legacy-migration-banner";
import { AiInsightsCard } from "@/features/ai/ai-insights-card";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const auth = await requireAuth();
  const supabase = await createSupabaseServerClient();
  const [data, { data: savedInsightRow }] = await Promise.all([
    getStudentDashboardData(auth.userId),
    supabase
      .from("ai_learning_recommendations")
      .select("insights")
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
  ]);
  const initialInsights = (savedInsightRow?.insights ?? null) as ComponentProps<
    typeof AiInsightsCard
  >["initial"];
  const masteryPct =
    data.totalWords > 0 ? Math.round((data.learnedCount / data.totalWords) * 100) : 0;
  const dailyPct =
    data.dailyGoal > 0 ? Math.min(100, Math.round((data.learnedToday / data.dailyGoal) * 100)) : 0;
  const studyMinutes = Math.round(data.totalStudySeconds / 60);
  const firstName = (auth.fullName || "Learner").split(/\s+/)[0];

  return (
    <div className="space-y-6">
      <LegacyMigrationCard />

      {/* Editorial Hero Row — Primary Focus Above the Fold */}
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card className="atelier-grid flex flex-col justify-between gap-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-2">
                <Badge variant="primary">
                  {new Date().toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric"
                  })}
                </Badge>
                {data.currentStreak > 0 ? (
                  <Badge variant="ember">
                    <Flame className="h-3 w-3" /> {data.currentStreak}-day streak
                  </Badge>
                ) : null}
              </div>

              <h1 className="font-display mt-4 text-4xl leading-[1.02] text-foreground sm:text-5xl">
                Welcome back, <em className="text-primary">{firstName}</em>
              </h1>
              <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                {data.learnedToday >= data.dailyGoal
                  ? "Daily goal complete. Keep reviewing or explore a new category."
                  : `${data.dailyGoal - data.learnedToday} ${data.dailyGoal - data.learnedToday === 1 ? "word" : "words"} left to hit today's goal of ${data.dailyGoal}.`}
              </p>
            </div>

            <RadialGoalRing
              percentage={dailyPct}
              size={96}
              strokeWidth={8}
              label={`${data.learnedToday}/${data.dailyGoal}`}
              sublabel="Today"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t pt-5">
            <Link href="/learn" className={cn(buttonVariants())}>
              <BookOpen className="h-4 w-4" /> Continue Flashcards
            </Link>
            <Link href="/quiz" className={cn(buttonVariants({ variant: "outline" }))}>
              <Brain className="h-4 w-4" /> Quick Quiz
            </Link>
            <Link href="/ai/tutor" className={cn(buttonVariants({ variant: "ghost" }))}>
              <Sparkles className="h-4 w-4 text-primary" /> Ask Tutor
            </Link>
          </div>
        </Card>

        {/* Refined Tonal Word of the Day (Dark-Mode Safe!) */}
        <TiltCard className="group h-full" maxTilt={4}>
          <Card className="flex h-full flex-col justify-between overflow-hidden border-[#141210]/10 bg-[#141210] p-6 text-[#F6F3EC] shadow-[var(--shadow-elevated)] dark:border-white/10 dark:bg-[#191B24] dark:text-[#F3EFE6] sm:p-7">
            {data.wordOfTheDay ? (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F6F3EC]/70">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A48]" />
                      Word of the Day
                    </span>
                    <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F6F3EC]/90">
                      {data.wordOfTheDay.difficulty}
                    </span>
                  </div>
                  <h2 className="font-display mt-4 text-4xl leading-none tracking-[-0.02em] sm:text-5xl">
                    {data.wordOfTheDay.word}
                  </h2>
                  <p className="mt-1.5 text-xs font-medium text-[#F6F3EC]/65">
                    {data.wordOfTheDay.pronunciation} · {data.wordOfTheDay.part_of_speech}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-[#F6F3EC]/90">
                    {data.wordOfTheDay.definition}
                  </p>
                  <blockquote className="mt-3 border-l-2 border-[#FF7A48] pl-3 text-xs italic text-[#F6F3EC]/70">
                    &ldquo;{data.wordOfTheDay.example_sentence}&rdquo;
                  </blockquote>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/12 pt-4">
                  <Link
                    href={`/vocabulary/${data.wordOfTheDay.slug ?? data.wordOfTheDay.word.toLowerCase()}`}
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "bg-[#F6F3EC] text-[#141210] hover:bg-white"
                    )}
                  >
                    Explore <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <div className="rounded-lg bg-white/10 text-[#F6F3EC]">
                    <SpeakButton
                      text={data.wordOfTheDay.word}
                      lang={data.settings?.pronunciation_accent ?? "en-US"}
                      rate={Number(data.settings?.pronunciation_rate ?? 1.0)}
                      label="Listen"
                      className="border-transparent bg-transparent text-[#F6F3EC] hover:bg-white/12"
                    />
                  </div>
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
        </TiltCard>
      </div>

      {/* Live Animated KPI Grid */}
      <FadeInStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Available Words",
            numeric: data.totalWords,
            suffix: "",
            sub: `${data.categories.filter((c) => c.wordCount > 0).length} active topics`,
            icon: BookOpen,
            accent: "bg-secondary text-primary"
          },
          {
            label: "Words Learned",
            numeric: data.learnedCount,
            suffix: "",
            sub: `${Math.max(0, data.totalWords - data.learnedCount)} remaining`,
            icon: CheckCircle2,
            accent: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
          },
          {
            label: "Current Streak",
            numeric: data.currentStreak,
            suffix: "d",
            sub: data.currentStreak > 0 ? "Consecutive active days" : "Learn a word to start",
            icon: Flame,
            accent: "bg-ember-soft text-ember"
          },
          {
            label: "Quiz Accuracy",
            numeric: data.quizzesCompleted > 0 ? data.averageAccuracy : null,
            suffix: "%",
            sub:
              data.quizzesCompleted > 0
                ? `${data.quizzesCompleted} quizzes · ${studyMinutes}m study`
                : `${data.bookmarkedCount} bookmarked`,
            icon: Target,
            accent: "bg-secondary text-primary"
          }
        ].map(({ label, numeric, suffix, sub, icon: Icon, accent }) => (
          <FadeInItem key={label}>
            <Card className="p-5 transition-transform duration-200 hover:-translate-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">{label}</span>
                <span className={cn("flex h-8 w-8 items-center justify-center rounded-xl", accent)}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="font-display mt-3 text-4xl leading-none text-foreground tabular-nums">
                {numeric !== null ? <AnimatedNumber value={numeric} suffix={suffix} /> : "—"}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">{sub}</p>
            </Card>
          </FadeInItem>
        ))}
      </FadeInStagger>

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
                  <Bookmark className="h-3.5 w-3.5 text-ember" /> {data.bookmarkedCount} saved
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
                    className="flex items-center justify-between rounded-xl border bg-surface/50 px-4 py-3 transition-all hover:border-primary/30 hover:bg-surface"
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
                className="group rounded-xl border bg-surface/40 p-3.5 transition-all hover:-translate-y-0.5 hover:border-primary/35 hover:bg-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl leading-none text-foreground group-hover:text-primary">
                    {w.word}
                  </span>
                  <Badge variant={difficultyBadgeVariant(w.difficulty)}>{w.difficulty}</Badge>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{w.definition}</p>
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
          <CardContent className="space-y-3.5">
            {data.categories.filter((cat) => cat.wordCount > 0).slice(0, 5).map((cat) => {
              const pct = cat.wordCount > 0 ? Math.round((cat.learnedCount / cat.wordCount) * 100) : 0;
              return (
                <Link key={cat.id} href={`/categories/${cat.slug}`} className="group block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold transition-colors group-hover:text-primary">
                      {cat.name}
                    </span>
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

      {/* Personalized AI Insights tucked neatly below primary learning workflow */}
      <AiInsightsCard initial={initialInsights} />
    </div>
  );
}
