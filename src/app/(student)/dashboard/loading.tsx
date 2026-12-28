import { Card } from "@/components/ui/primitives";

export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card className="h-60 bg-muted/60" />
        <Card className="h-60 bg-foreground/12" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="h-28 bg-muted/60" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="h-72 bg-muted/60" />
        <Card className="h-72 bg-muted/60" />
      </div>
    </div>
  );
}
