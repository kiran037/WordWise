import { Card } from "@/components/ui/primitives";

export default function VocabularyLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading vocabulary library">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3 w-28 rounded bg-muted" />
          <div className="h-10 w-72 rounded-xl bg-muted" />
        </div>
        <div className="h-10 w-20 rounded-lg bg-muted" />
      </div>
      <Card className="h-18 bg-muted/60" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <Card key={i} className="h-40 bg-muted/60" />
        ))}
      </div>
    </div>
  );
}
