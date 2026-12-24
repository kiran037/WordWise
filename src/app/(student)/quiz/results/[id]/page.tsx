import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import { getQuizSessionForUser } from "@/services/quiz.service";
import { Badge, Card } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { MasteryRing } from "@/components/shared/svg-charts";
import { RetryIncorrectButton } from "@/features/student/retry-quiz-button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function QuizResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  const { id } = await params;
  const session = await getQuizSessionForUser(auth.userId, id);
  if (!session) notFound();

  const { attempt, questions } = session;
  const pct = Math.round(Number(attempt.score_percentage));
  const hasIncorrect = attempt.incorrect_answers > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="flex flex-col items-center p-8 text-center">
        <MasteryRing percentage={pct} label={`${attempt.correct_answers}/${attempt.total_questions}`} />
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">
          {pct >= 80 ? "Excellent Result!" : pct >= 50 ? "Solid Practice!" : "Keep Practicing!"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {attempt.difficulty} quiz · {attempt.correct_answers} correct · {attempt.incorrect_answers}{" "}
          incorrect · {attempt.time_taken}s
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link href="/quiz" className={cn(buttonVariants())}>
            New Quiz
          </Link>
          {hasIncorrect ? <RetryIncorrectButton sourceAttemptId={attempt.id} /> : null}
          <Link href="/dashboard" className={cn(buttonVariants({ variant: "secondary" }))}>
            Dashboard
          </Link>
        </div>
      </Card>

      <div className="space-y-3">
        <h2 className="text-base font-bold">Answer Review</h2>
        {questions.map((q, idx) => (
          <Card
            key={q.id}
            className={cn(
              "border-l-4 p-5",
              q.isCorrect ? "border-l-emerald-500" : "border-l-red-500"
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={q.isCorrect ? "success" : "danger"}>
                {q.isCorrect ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <XCircle className="h-3 w-3" />
                )}
                {q.isCorrect ? "Correct" : "Incorrect"}
              </Badge>
              <Badge>Q{idx + 1} · {q.questionType}</Badge>
            </div>
            <p className="mt-2 text-sm font-semibold">{q.promptText}</p>
            <div className="mt-2 space-y-1 text-xs text-muted-foreground">
              <p>
                <strong>Your answer:</strong> {q.selectedAnswer ?? "Not answered"}
              </p>
              {!q.isCorrect && q.correctAnswer ? (
                <p className="text-emerald-700 dark:text-emerald-300">
                  <strong>Correct answer:</strong> {q.correctAnswer}
                </p>
              ) : null}
              {q.explanation ? <p className="pt-1">{q.explanation}</p> : null}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
