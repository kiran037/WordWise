/**
 * Real live Gemini AI end-to-end validation across WordWise's structured JSON & text features.
 * Uses apps/api/.env GEMINI_API_KEY + GEMINI_MODEL (NEVER prints the key!).
 */
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

function parseEnv(filePath) {
  const out = {};
  for (const raw of fs.readFileSync(filePath, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
  }
  return out;
}

const env = parseEnv(path.join(process.cwd(), "apps/api/.env"));
const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
const model = env.GEMINI_MODEL || "gemini-3.8-flash";

function stripFences(t) {
  const s = (t || "").trim();
  return s.startsWith("```") ? s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim() : s;
}

const explainerSchema = z.object({
  simpleMeaning: z.string().min(3),
  detailedExplanation: z.string().min(10),
  easyDefinition: z.string().min(3),
  pronunciationGuide: z.string().min(1),
  examples: z.array(z.string().min(5)).min(1).max(5),
  synonyms: z.array(z.string()).max(8),
  antonyms: z.array(z.string()).max(8),
  commonMistakes: z.string(),
  mnemonic: z.string()
});

const writingSchema = z.object({
  correctedText: z.string().min(5),
  overallFeedback: z.string().min(5),
  mistakes: z.array(z.object({ original: z.string(), correction: z.string(), explanation: z.string() })).max(20),
  vocabularySuggestions: z.array(z.string()).max(8)
});

const smartQuizSchema = z.object({
  questions: z.array(
    z.object({
      prompt: z.string().min(5),
      questionType: z.enum(["meaning", "word", "sentence", "synonym", "antonym", "identification"]),
      options: z.array(z.string().min(1)).length(4),
      correctAnswer: z.string().min(1),
      explanation: z.string().min(5)
    }).refine((q) => q.options.includes(q.correctAnswer), "correctAnswer must be in options")
      .refine((q) => new Set(q.options.map((o) => o.toLowerCase().trim())).size === 4, "4 unique options required")
  ).min(1).max(15)
});

async function testText(name, systemInstruction, prompt) {
  const t0 = Date.now();
  const r = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { systemInstruction, temperature: 0.5, maxOutputTokens: 500 }
  });
  const text = (r.text || "").trim();
  const ok = text.length > 20;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name} (${Date.now() - t0}ms) chars=${text.length} tokens=${r.usageMetadata?.totalTokenCount ?? 0}`);
  if (!ok) throw new Error(`${name} returned empty/short text`);
}

async function testJson(name, prompt, schema) {
  const t0 = Date.now();
  const r = await ai.models.generateContent({
    model,
    contents: prompt,
    config: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: 1600 }
  });
  const raw = stripFences(r.text || "");
  const parsed = JSON.parse(raw);
  const checked = schema.safeParse(parsed);
  console.log(`[${checked.success ? "PASS" : "FAIL"}] ${name} (${Date.now() - t0}ms) zod=${checked.success} tokens=${r.usageMetadata?.totalTokenCount ?? 0}`);
  if (!checked.success) {
    console.log("  Zod error:", JSON.stringify(checked.error.issues));
    throw new Error(`${name} failed Zod validation`);
  }
}

async function main() {
  console.log(`Testing live Gemini model: ${model}`);
  await testText("AI Tutor", "You are WordWise AI Tutor, a patient English teacher.", "Explain the difference between 'affect' and 'effect' in two short examples.");
  await testJson("Word Explainer", 'Explain the English word "Eloquent" at a normal level. Return JSON with keys: simpleMeaning, detailedExplanation, easyDefinition, pronunciationGuide, examples (array of 3 sentences), synonyms (array), antonyms (array), commonMistakes, mnemonic.', explainerSchema);
  await testJson("Writing Assistant", 'Review the text in "grammar" mode. Return JSON with keys: correctedText, overallFeedback, mistakes (array of {original, correction, explanation}), vocabularySuggestions (array of strings).\n\nText:\nShe go to college everyday and learn many new word.', writingSchema);
  await testJson("AI Smart Quiz Generator", 'Create 3 multiple-choice English vocabulary quiz questions (Intermediate). Return JSON: { "questions": [ { "prompt": string, "questionType": "meaning"|"word"|"sentence"|"synonym"|"antonym"|"identification", "options": [4 unique strings], "correctAnswer": exact string matching one option, "explanation": string } ] }.', smartQuizSchema);
  await testText("Sentence Builder", "Generate 3 natural example sentences showcasing the given word.", 'Word: "Resilient", level: Intermediate');
  await testText("Sentence Check", "Evaluate whether the target English word is used correctly and offer one refined version.", 'Word: "Benevolent". Sentence: "Our benevolent teacher stayed late to help everyone."');
  await testText("Word Comparison", "Clearly compare two English words with nuance and examples.", 'Compare "Imply" vs "Infer".');
  await testText("Word Discovery", "Suggest 4 useful English words matching the theme with brief definitions.", 'Theme: "Confident presentations", level: Intermediate');
  await testText("Conversation Practice", "Role-play briefly as an interviewer asking one polite opening question.", "Let's practice a job interview for a junior software developer role.");
  console.log("\nALL 9 LIVE GEMINI FEATURE CHECKS PASSED!");
}

main().catch((err) => {
  console.error("\nGEMINI TEST SUITE FAILED:", err?.message ?? err);
  process.exit(1);
});
