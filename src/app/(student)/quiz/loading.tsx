import { Card } from "@/components/ui/primitives";

export default function QuizLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading quizzes">
      <div className="space-y-2">
        <div className="h-8 w-48 rounded-xl bg-muted" />
        <div className="h-4 w-80 max-w-full rounded bg-muted" />
      </div>
      <Card className="h-80 bg-muted/60" />
    </div>
  );
}
