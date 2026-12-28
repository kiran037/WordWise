import { Card } from "@/components/ui/primitives";

export default function AdminLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading admin panel">
      <div className="space-y-2">
        <div className="h-3 w-32 rounded bg-muted" />
        <div className="h-10 w-60 rounded-xl bg-muted" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[1, 2, 3, 4, 5].map((i) => (
          <Card key={i} className="h-28 bg-muted/60" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="h-64 bg-muted/60" />
        <Card className="h-64 bg-muted/60" />
      </div>
    </div>
  );
}
