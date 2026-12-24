import { notFound, redirect } from "next/navigation";
import { requireAuth } from "@/lib/permissions/rbac";
import { getQuizSessionForUser } from "@/services/quiz.service";
import { QuizRunner } from "@/features/student/quiz-client";

export const dynamic = "force-dynamic";

export default async function QuizAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  const { id } = await params;
  const session = await getQuizSessionForUser(auth.userId, id);
  if (!session) notFound();

  if (session.attempt.status === "completed") {
    redirect(`/quiz/results/${id}`);
  }

  return (
    <div className="py-2">
      <QuizRunner attemptId={session.attempt.id} initialQuestions={session.questions} />
    </div>
  );
}
