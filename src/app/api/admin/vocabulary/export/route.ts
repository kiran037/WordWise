import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { escapeCsvCell } from "@/lib/utils/learning";
import { apiError, handleUnexpectedError } from "@/lib/api/response";

export async function GET() {
  try {
    await requirePermission("vocabulary:write");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("vocabulary_words")
      .select(
        "word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, status, synonyms, antonyms, vocabulary_categories(name)"
      )
      .order("word");

    if (error) return handleUnexpectedError("csv_export", error);

    const header = [
      "word",
      "definition",
      "explanation",
      "pronunciation",
      "part_of_speech",
      "example_sentence",
      "difficulty",
      "status",
      "category",
      "synonyms",
      "antonyms"
    ].join(",");

    const lines = (data ?? []).map((row) => {
      const rec = row as Record<string, unknown> & {
        vocabulary_categories?: { name?: string } | { name?: string }[] | null;
      };
      const catRel = rec.vocabulary_categories;
      const catName = Array.isArray(catRel) ? catRel[0]?.name ?? "" : catRel?.name ?? "";
      const syns = Array.isArray(rec.synonyms) ? rec.synonyms.join("|") : "";
      const ants = Array.isArray(rec.antonyms) ? rec.antonyms.join("|") : "";
      return [
        rec.word,
        rec.definition,
        rec.explanation,
        rec.pronunciation,
        rec.part_of_speech,
        rec.example_sentence,
        rec.difficulty,
        rec.status,
        catName,
        syns,
        ants
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csv = [header, ...lines].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="wordwise-vocabulary.csv"',
        "Cache-Control": "no-store"
      }
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return apiError(err.code, err.message, err.status);
    }
    return handleUnexpectedError("csv_export", err);
  }
}
