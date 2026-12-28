import { Card } from "@/components/ui/primitives";

export default function LearnLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading flashcards">
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-xl bg-muted" />
        <div className="h-4 w-96 max-w-full rounded bg-muted" />
      </div>
      <Card className="mx-auto h-96 max-w-2xl rounded-3xl bg-muted/60" />
    </div>
  );
}
