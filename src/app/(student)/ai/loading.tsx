import { Card } from "@/components/ui/primitives";

export default function AiLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading AI studio">
      <div className="space-y-2">
        <div className="h-3 w-24 rounded bg-muted" />
        <div className="h-10 w-64 rounded-xl bg-muted" />
      </div>
      <Card className="h-44 rounded-[28px] bg-foreground/12" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <Card key={i} className="h-32 bg-muted/60" />
        ))}
      </div>
    </div>
  );
}
