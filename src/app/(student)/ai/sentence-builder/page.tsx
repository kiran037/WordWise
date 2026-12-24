import { requireAuth } from "@/lib/permissions/rbac";
import { SentenceBuilderClient } from "@/features/ai/ai-tools-client";

export const dynamic = "force-dynamic";

export default async function SentenceBuilderPage() {
  await requireAuth();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">AI Sentence Builder</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate contextual sentences, fill-in-the-blank drills, and word scramble practice.
        </p>
      </div>
      <SentenceBuilderClient />
    </div>
  );
}
