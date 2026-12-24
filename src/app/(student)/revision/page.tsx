import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/primitives";
import { RevisionCardSession } from "@/features/ai/ai-tools-client";

export const dynamic = "force-dynamic";

export default async function RevisionPage() {
  const auth = await requireAuth();
  const supabase = await createSupabaseServerClient();
  const nowIso = new Date().toISOString();

  const [{ data: dueSchedules }, { data: learnedRows }] = await Promise.all([
    supabase
      .from("word_review_schedules")
      .select("word_id, next_review_at, lapses, vocabulary_words(id, word, definition, example_sentence, difficulty)")
      .eq("user_id", auth.userId)
      .lte("next_review_at", nowIso)
      .order("next_review_at", { ascending: true })
      .limit(20),
    supabase
      .from("user_progress")
      .select("word_id, vocabulary_words(id, word, definition, example_sentence, difficulty)")
      .eq("user_id", auth.userId)
      .eq("is_learned", true)
      .limit(20)
  ]);

  const seen = new Set<string>();
  const sessionWords: Array<{
    id: string;
    word: string;
    definition: string;
    example_sentence: string;
    difficulty: string;
  }> = [];

  for (const row of [...(dueSchedules ?? []), ...(learnedRows ?? [])]) {
    const rel = row.vocabulary_words as
      | { id: string; word: string; definition: string; example_sentence: string; difficulty: string }
      | Array<{ id: string; word: string; definition: string; example_sentence: string; difficulty: string }>
      | null;
    const w = Array.isArray(rel) ? rel[0] : rel;
    if (w && !seen.has(w.id)) {
      seen.add(w.id);
      sessionWords.push(w);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Smart Revision (Spaced Repetition)</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Deterministic SM-2 scheduling keeps reviews reliable without arbitrary AI-generated dates.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Due for Review</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{dueSchedules?.length ?? 0}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Learned Pool</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{learnedRows?.length ?? 0}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Queued This Session</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{sessionWords.length}</p>
        </Card>
      </div>

      <RevisionCardSession words={sessionWords} />
    </div>
  );
}
