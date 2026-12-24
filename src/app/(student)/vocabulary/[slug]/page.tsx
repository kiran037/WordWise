import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getWordBySlugForUser } from "@/services/vocabulary.service";
import { Badge, Card, difficultyBadgeVariant } from "@/components/ui/primitives";
import { SpeakButton } from "@/components/shared/speak-button";
import { BookmarkToggleButton, LearnToggleButton } from "@/features/student/word-actions";
import { AiWordExplainer } from "@/features/ai/ai-word-explainer";

export const dynamic = "force-dynamic";

export default async function WordDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const auth = await requireAuth();
  const { slug } = await params;
  const { word, related } = await getWordBySlugForUser(auth.userId, slug);
  if (!word) notFound();

  const supabase = await createSupabaseServerClient();
  const { data: userPrefs } = await supabase
    .from("user_settings")
    .select("pronunciation_rate, pronunciation_accent, auto_play_audio")
    .eq("user_id", auth.userId)
    .maybeSingle();
  const speechRate = Number(userPrefs?.pronunciation_rate ?? 0.92);
  const speechLang = String(userPrefs?.pronunciation_accent ?? "en-US");
  const autoPlayAudio = Boolean(userPrefs?.auto_play_audio ?? false);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/vocabulary"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Vocabulary Library
      </Link>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{word.part_of_speech}</Badge>
          <Badge variant={difficultyBadgeVariant(word.difficulty)}>{word.difficulty}</Badge>
          {word.category ? (
            <Link href={`/categories/${word.category.slug}`}>
              <Badge>{word.category.name}</Badge>
            </Link>
          ) : null}
          {word.isLearned ? <Badge variant="success">Learned</Badge> : null}
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{word.word}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {word.pronunciation ? (
            <span className="rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground">
              {word.pronunciation}
            </span>
          ) : null}
          <SpeakButton
            text={word.word}
            lang={speechLang}
            rate={speechRate}
            autoPlay={autoPlayAudio}
          />
        </div>

        {word.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={word.image_url}
            alt={`Illustration for ${word.word}`}
            className="mt-6 max-h-64 w-full rounded-xl border object-cover"
          />
        ) : null}

        <div className="mt-7 space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Definition
            </p>
            <p className="mt-1 text-lg font-semibold">{word.definition}</p>
          </div>
          {word.explanation ? (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Simple Explanation
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {word.explanation}
              </p>
            </div>
          ) : null}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Example Sentences
            </p>
            <div className="mt-2 space-y-2">
              <blockquote className="rounded-xl border-l-4 border-primary bg-muted p-4 text-sm italic">
                &ldquo;{word.example_sentence}&rdquo;
              </blockquote>
              {word.extra_examples.map((ex, i) => (
                <blockquote key={i} className="rounded-xl border-l-2 border-border bg-muted/50 p-3 text-sm italic">
                  &ldquo;{ex}&rdquo;
                </blockquote>
              ))}
            </div>
          </div>

          {word.synonyms.length > 0 || word.antonyms.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Synonyms
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {word.synonyms.length > 0 ? (
                    word.synonyms.map((s) => (
                      <Badge key={s} variant="success">
                        {s}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">None listed yet</span>
                  )}
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Antonyms
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {word.antonyms.length > 0 ? (
                    word.antonyms.map((a) => (
                      <Badge key={a} variant="danger">
                        {a}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">None listed yet</span>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <div className="flex flex-wrap gap-2">
            <LearnToggleButton wordId={word.id} initialLearned={word.isLearned} />
            <BookmarkToggleButton wordId={word.id} initialBookmarked={word.isBookmarked} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Reviewed {word.timesReviewed}× · Updated {new Date(word.updated_at).toLocaleDateString()}
          </p>
        </div>
      </Card>

      <AiWordExplainer wordId={word.id} word={word.word} />

      {related.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-base font-bold">Related Words in {word.category?.name}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => (
              <Link
                key={r.id}
                href={`/vocabulary/${r.slug ?? r.word.toLowerCase()}`}
                className="rounded-xl border bg-card p-4 transition-colors hover:border-primary/40"
              >
                <p className="font-bold">{r.word}</p>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{r.definition}</p>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
