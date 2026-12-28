import { Card } from "@/components/ui/primitives";

export default function StudentLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading page">
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-muted" />
        <div className="h-9 w-64 rounded-xl bg-muted" />
        <div className="h-4 w-80 max-w-full rounded bg-muted" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Card key={i} className="h-36 bg-muted/60" />
        ))}
      </div>
    </div>
  );
}
