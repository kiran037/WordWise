import { requireAuth } from "@/lib/permissions/rbac";
import { WordComparisonClient } from "@/features/ai/ai-tools-client";

export const dynamic = "force-dynamic";

export default async function WordComparisonPage() {
  await requireAuth();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">AI Word Comparison</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Compare confusing English words side by side with grammar notes, memory tricks, and a mini-quiz.
        </p>
      </div>
      <WordComparisonClient />
    </div>
  );
}
