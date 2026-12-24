// Repeatable, idempotent CLI seed runner for WordWise 2.0.
// Usage:
//   node scripts/seed/run-seed.mjs verify      (offline integrity check — no DB creds needed!)
//   node scripts/seed/run-seed.mjs categories  (upsert 10 categories)
//   node scripts/seed/run-seed.mjs vocabulary  (upsert 500+ words)
//   node scripts/seed/run-seed.mjs quizzes     (upsert verified quiz seed questions)
//   node scripts/seed/run-seed.mjs all         (run categories -> vocabulary -> quizzes)
//
// Reads SUPABASE_URL and SUPABASE_SECRET_KEY strictly from environment variables /
// `apps/api/.env` (falling back to `.env.local` for SUPABASE_URL only) — NEVER hardcoded!
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const SEED_DIR = path.join(ROOT, "supabase", "seed");

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

function loadDotEnv() {
  loadEnvFile(path.join(ROOT, "apps", "api", ".env"));
  loadEnvFile(path.join(ROOT, ".env.local"));
}

function readJson(filename) {
  return JSON.parse(fs.readFileSync(path.join(SEED_DIR, filename), "utf8"));
}

function verifyOffline() {
  const categories = readJson("categories.json");
  const words = readJson("vocabulary_500.json");
  const quizzes = readJson("quiz_seed.json");

  const errors = [];
  const catSlugs = new Set();
  for (const c of categories) {
    if (!c.name || !c.slug) errors.push(`Invalid category: ${JSON.stringify(c)}`);
    if (catSlugs.has(c.slug)) errors.push(`Duplicate category slug: ${c.slug}`);
    catSlugs.add(c.slug);
  }

  const seenWords = new Set();
  const seenSlugs = new Set();
  const catCounts = {};
  const diffCounts = {};
  const allowedDiffs = new Set(["Beginner", "Elementary", "Intermediate", "Upper Intermediate", "Advanced"]);

  for (const w of words) {
    const lk = w.word.toLowerCase().trim();
    if (seenWords.has(lk)) errors.push(`Duplicate word: ${w.word}`);
    if (seenSlugs.has(w.slug)) errors.push(`Duplicate slug: ${w.slug}`);
    seenWords.add(lk);
    seenSlugs.add(w.slug);

    if (!catSlugs.has(w.categorySlug)) errors.push(`Unknown category for "${w.word}": ${w.categorySlug}`);
    if (!allowedDiffs.has(w.difficulty)) errors.push(`Invalid difficulty for "${w.word}": ${w.difficulty}`);
    if (!w.pronunciation) errors.push(`Missing pronunciation for "${w.word}"`);
    if (!w.definition || w.definition.length < 5) errors.push(`Missing/short definition for "${w.word}"`);
    if (!w.detailedDefinition || w.detailedDefinition.length < 10) errors.push(`Missing detailedDefinition for "${w.word}"`);
    if (!w.exampleSentence || w.exampleSentence.length < 8) errors.push(`Missing example 1 for "${w.word}"`);
    if (!Array.isArray(w.extraExamples) || w.extraExamples.length < 1) errors.push(`Needs >=2 examples for "${w.word}"`);

    catCounts[w.categorySlug] = (catCounts[w.categorySlug] ?? 0) + 1;
    diffCounts[w.difficulty] = (diffCounts[w.difficulty] ?? 0) + 1;
  }

  const qKeys = new Set();
  for (const q of quizzes) {
    if (qKeys.has(q.seedKey)) errors.push(`Duplicate quiz seedKey: ${q.seedKey}`);
    qKeys.add(q.seedKey);
    if (!seenSlugs.has(q.wordSlug)) errors.push(`Quiz references unknown word slug: ${q.wordSlug}`);
    if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`Quiz must have 4 options: ${q.seedKey}`);
    if (!q.options.includes(q.correctAnswer)) errors.push(`Quiz correctAnswer not in options: ${q.seedKey}`);
    if (new Set(q.options.map((o) => o.toLowerCase().trim())).size !== 4) errors.push(`Quiz has duplicate options: ${q.seedKey}`);
  }

  console.log("=== WordWise Seed Verification Report (Offline) ===");
  console.log(`Categories:      ${categories.length}`);
  console.log(`Unique words:    ${words.length} (target >= 500: ${words.length >= 500 ? "PASS" : "FAIL"})`);
  console.log(`Legacy v1 kept:  ${words.filter((w) => w.source === "legacy-v1").length}`);
  console.log(`Quiz questions:  ${quizzes.length}`);
  console.log("Category breakdown:", catCounts);
  console.log("Difficulty breakdown:", diffCounts);

  if (words.length < 500) errors.push(`Total word count ${words.length} is below required 500.`);
  if (errors.length > 0) {
    console.error(`\nVERIFICATION FAILED (${errors.length} errors):`);
    errors.slice(0, 20).forEach((e) => console.error("  -", e));
    process.exit(1);
  }
  console.log("\nVERIFICATION PASSED — 0 errors, 0 duplicates, 100% schema valid.");
}

function getSupabaseAdmin() {
  loadDotEnv();
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SECRET_KEY || "").trim();
  const invalid = [];
  if (!url || !/^https:\/\//i.test(url) || /YOUR_PROJECT_REF|REPLACE_ME/i.test(url)) {
    invalid.push("SUPABASE_URL (must be an https:// URL)");
  }
  if (!key || /YOUR_KEY|YOUR_SUPABASE|REPLACE_ME/i.test(key)) {
    invalid.push("SUPABASE_SECRET_KEY");
  }
  if (invalid.length > 0) {
    console.error(
      "Missing or invalid Supabase environment variables in apps/api/.env:\n" +
        invalid.map((n) => `  - ${n}`).join("\n") +
        "\nRun `npm run seed:verify` for offline dataset verification."
    );
    process.exit(1);
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function seedCategories(sb) {
  const categories = readJson("categories.json");
  let upserted = 0;
  let failed = 0;
  for (const c of categories) {
    const { error } = await sb.from("vocabulary_categories").upsert(
      {
        name: c.name,
        slug: c.slug,
        description: c.description,
        icon: c.icon,
        color: c.color,
        display_order: c.displayOrder,
        is_visible: c.isVisible
      },
      { onConflict: "slug" }
    );
    if (error) {
      failed += 1;
      console.error(`  [FAIL] category ${c.slug}:`, error.message);
    } else upserted += 1;
  }
  console.log(`[seed:categories] upserted=${upserted} failed=${failed}`);
  return failed;
}

async function seedVocabulary(sb) {
  const words = readJson("vocabulary_500.json");
  const { data: cats, error: catErr } = await sb.from("vocabulary_categories").select("id, slug");
  if (catErr) throw new Error(catErr.message);
  const catMap = new Map((cats ?? []).map((c) => [c.slug, c.id]));

  let inserted = 0;
  let skipped = 0;
  let failed = 0;
  const chunkSize = 50;
  for (let i = 0; i < words.length; i += chunkSize) {
    const batch = words.slice(i, i + chunkSize).map((w) => ({
      word: w.word,
      slug: w.slug,
      definition: w.definition,
      detailed_definition: w.detailedDefinition,
      explanation: w.explanation,
      pronunciation: w.pronunciation,
      part_of_speech: w.partOfSpeech,
      example_sentence: w.exampleSentence,
      extra_examples: w.extraExamples,
      synonyms: w.synonyms,
      antonyms: w.antonyms,
      difficulty: w.difficulty,
      status: w.status,
      category_id: catMap.get(w.categorySlug) ?? null
    }));
    const valid = batch.filter((b) => b.category_id !== null);
    skipped += batch.length - valid.length;
    if (valid.length === 0) continue;

    const { error } = await sb.from("vocabulary_words").upsert(valid, { onConflict: "slug" });
    if (error) {
      failed += valid.length;
      console.error(`  [FAIL] vocab batch ${i}..${i + valid.length}:`, error.message);
    } else inserted += valid.length;
  }
  console.log(`[seed:vocabulary] upserted=${inserted} skipped=${skipped} failed=${failed}`);
  return failed;
}

async function seedQuizzes(sb) {
  const quizzes = readJson("quiz_seed.json");
  const { data: words } = await sb.from("vocabulary_words").select("id, slug");
  const { data: cats } = await sb.from("vocabulary_categories").select("id, slug");
  const wordMap = new Map((words ?? []).map((w) => [w.slug, w.id]));
  const catMap = new Map((cats ?? []).map((c) => [c.slug, c.id]));

  let upserted = 0;
  let skipped = 0;
  let failed = 0;
  for (const q of quizzes) {
    const wordId = wordMap.get(q.wordSlug) ?? null;
    const catId = catMap.get(q.categorySlug) ?? null;
    if (!wordId || !catId) {
      skipped += 1;
      continue;
    }
    const { error } = await sb.from("quiz_seed_questions").upsert(
      {
        seed_key: q.seedKey,
        word_id: wordId,
        category_id: catId,
        question_type: q.questionType,
        difficulty: q.difficulty,
        question_text: q.questionText,
        options: q.options,
        correct_answer: q.correctAnswer,
        explanation: q.explanation,
        is_active: true
      },
      { onConflict: "seed_key" }
    );
    if (error) {
      failed += 1;
      console.error(`  [FAIL] quiz ${q.seedKey}:`, error.message);
    } else upserted += 1;
  }
  console.log(`[seed:quizzes] upserted=${upserted} skipped=${skipped} failed=${failed}`);
  return failed;
}

const cmd = process.argv[2] ?? "verify";
if (cmd === "verify") {
  verifyOffline();
} else if (cmd === "categories") {
  process.exit((await seedCategories(getSupabaseAdmin())) > 0 ? 1 : 0);
} else if (cmd === "vocabulary") {
  process.exit((await seedVocabulary(getSupabaseAdmin())) > 0 ? 1 : 0);
} else if (cmd === "quizzes") {
  process.exit((await seedQuizzes(getSupabaseAdmin())) > 0 ? 1 : 0);
} else if (cmd === "all") {
  const sb = getSupabaseAdmin();
  const f1 = await seedCategories(sb);
  const f2 = await seedVocabulary(sb);
  const f3 = await seedQuizzes(sb);
  process.exit(f1 + f2 + f3 > 0 ? 1 : 0);
} else {
  console.error(`Unknown seed command "${cmd}". Use: verify | categories | vocabulary | quizzes | all`);
  process.exit(1);
}
