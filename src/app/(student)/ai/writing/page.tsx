import { requireAuth } from "@/lib/permissions/rbac";
import { WritingAssistantClient } from "@/features/ai/ai-tools-client";

export const dynamic = "force-dynamic";

export default async function AiWritingPage() {
  await requireAuth();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">AI Writing Assistant</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Explains grammar mistakes, preserves your meaning, and upgrades vocabulary across 8 modes.
        </p>
      </div>
      <WritingAssistantClient />
    </div>
  );
}
