import { requireAuth } from "@/lib/permissions/rbac";
import { WordDiscoveryClient } from "@/features/ai/ai-tools-client";

export const dynamic = "force-dynamic";

export default async function WordDiscoveryPage() {
  await requireAuth();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">AI Word Discovery</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Discover targeted vocabulary using natural language. Saved words stay private drafts until admin review.
        </p>
      </div>
      <WordDiscoveryClient />
    </div>
  );
}
