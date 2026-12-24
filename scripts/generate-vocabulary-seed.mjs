// Generates repeatable, idempotent SQL migration 004_seed_vocabulary.sql
// directly from the existing legacy js/data.js without losing a single field.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const dataPath = path.join(ROOT, "js", "data.js");
const outPath = path.join(ROOT, "supabase", "migrations", "004_seed_vocabulary.sql");

const sandbox = { window: {}, console };
sandbox.window = sandbox;
vm.runInNewContext(fs.readFileSync(dataPath, "utf8"), sandbox);

const words = sandbox.WordWise?.WORDS || [];
if (words.length === 0) {
  throw new Error("No vocabulary words found in js/data.js");
}

function sqlString(value) {
  return "'" + String(value ?? "").replace(/'/g, "''") + "'";
}

function slugify(name) {
  return String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const lines = [
  "-- ==============================================================================",
  `-- WordWise 2.0 — Migration 004: Vocabulary Seed (${words.length} Existing Words)`,
  "-- Auto-generated from js/data.js via `npm run seed:vocabulary`.",
  "-- Safe to re-run (ON CONFLICT (legacy_id) DO UPDATE).",
  "-- ==============================================================================",
  ""
];

for (const w of words) {
  lines.push(
    "INSERT INTO public.vocabulary_words " +
      "(legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) " +
      "SELECT " +
      [
        Number(w.id),
        sqlString(w.word),
        sqlString(w.meaning),
        sqlString(w.explanation),
        sqlString(w.pronunciation),
        sqlString(w.partOfSpeech),
        sqlString(w.example),
        sqlString(w.difficulty),
        "c.id"
      ].join(", ") +
      ` FROM public.vocabulary_categories c WHERE c.slug = ${sqlString(slugify(w.category))} ` +
      "ON CONFLICT (legacy_id) DO UPDATE SET " +
      "word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, " +
      "pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, " +
      "example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, " +
      "category_id = EXCLUDED.category_id;"
  );
}

lines.push("");
fs.writeFileSync(outPath, lines.join("\n"), "utf8");
console.log(`Generated ${outPath} with ${words.length} vocabulary records.`);
