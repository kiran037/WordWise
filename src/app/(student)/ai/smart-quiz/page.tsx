import { requireAuth } from "@/lib/permissions/rbac";
import { getVisibleCategoriesWithProgress } from "@/services/vocabulary.service";
import { SmartQuizGeneratorClient } from "@/features/ai/ai-tools-client";

export const dynamic = "force-dynamic";

export default async function AiSmartQuizPage() {
  const auth = await requireAuth();
  const categories = await getVisibleCategoriesWithProgress(auth.userId);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">AI Smart Quiz Generator</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate custom Zod-validated quizzes focused on your weak areas, bookmarks, or custom topics.
        </p>
      </div>
      <SmartQuizGeneratorClient categories={categories} />
    </div>
  );
}
