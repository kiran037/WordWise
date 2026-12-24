/**
 * Shared pure utilities for slugifying, CSV import/export, date/WOTD selection,
 * and learning streak calculation (100% testable with zero framework coupling).
 */

import type { DifficultyLevel, QuestionType, QuizDifficulty, VocabularyWordRow } from "@/types/database";

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getTodayUtcDateString(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Deterministic fallback Word of the Day selector across published words.
 * Guarantees every user sees the exact same word on a given UTC calendar date.
 */
export function selectDeterministicWordIndex(dateStr: string, total: number): number {
  if (total <= 0) return 0;
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return hash % total;
}

/**
 * Computes consecutive active days streak from real ISO timestamp records.
 * Never fabricates activity.
 */
export function calculateLearningStreak(timestamps: string[], today: Date = new Date()): number {
  if (timestamps.length === 0) return 0;
  const daySet = new Set<string>();
  for (const ts of timestamps) {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      daySet.add(d.toISOString().slice(0, 10));
    }
  }
  if (daySet.size === 0) return 0;

  let streak = 0;
  const cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  // Allow streak to stay alive if user hasn't studied today yet but did study yesterday
  if (!daySet.has(cursor.toISOString().slice(0, 10))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (daySet.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

/**
 * Safe Fisher–Yates shuffle returning a new array.
 */
export function shuffleArray<T>(input: readonly T[]): T[] {
  const arr = input.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j] as T;
    arr[j] = tmp as T;
  }
  return arr;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface GeneratedQuizQuestion {
  wordId: string;
  orderIndex: number;
  questionType: QuestionType;
  promptText: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

/**
 * Builds randomized, duplicate-free quiz questions strictly on the server.
 * Correct answers stay in PostgreSQL and are never sent to the browser before submission.
 */
export function buildServerQuizQuestions(
  targetPool: VocabularyWordRow[],
  distractorPool: VocabularyWordRow[],
  questionCount: number,
  requestedTypes: QuestionType[]
): GeneratedQuizQuestion[] {
  const uniqueTargets = shuffleArray(targetPool).slice(0, Math.min(questionCount, targetPool.length));
  const pool = distractorPool.length >= 4 ? distractorPool : targetPool;
  const results: GeneratedQuizQuestion[] = [];

  for (let i = 0; i < uniqueTargets.length; i++) {
    const word = uniqueTargets[i];
    if (!word) continue;

    // Pick eligible format rotating across requested types
    const candidateType = requestedTypes[i % requestedTypes.length] ?? "meaning";
    let actualType: QuestionType = candidateType;
    if (actualType === "synonym" && word.synonyms.length === 0) actualType = "meaning";
    if (actualType === "antonym" && word.antonyms.length === 0) actualType = "word";

    const blankRegex = new RegExp(`\\b${escapeRegExp(word.word)}\\b`, "i");
    const hasBlank = blankRegex.test(word.example_sentence);
    if (actualType === "sentence" && !hasBlank) actualType = "word";

    // Pick 3 unique distractors (preferring same part of speech)
    const samePos = shuffleArray(
      pool.filter((c) => c.id !== word.id && c.part_of_speech === word.part_of_speech)
    );
    const others = shuffleArray(
      pool.filter((c) => c.id !== word.id && c.part_of_speech !== word.part_of_speech)
    );
    const candidates = samePos.concat(others);

    let promptText = "";
    let correctAnswer = "";
    const distractors: string[] = [];

    if (actualType === "meaning") {
      promptText = `What is the definition of "${word.word}"?`;
      correctAnswer = word.definition;
      const seen = new Set([correctAnswer.toLowerCase()]);
      for (const c of candidates) {
        if (distractors.length >= 3) break;
        const k = c.definition.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          distractors.push(c.definition);
        }
      }
    } else if (actualType === "word") {
      promptText = `Which word matches this definition: "${word.definition}"`;
      correctAnswer = word.word;
      const seen = new Set([correctAnswer.toLowerCase()]);
      for (const c of candidates) {
        if (distractors.length >= 3) break;
        const k = c.word.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          distractors.push(c.word);
        }
      }
    } else if (actualType === "sentence") {
      const blanked = word.example_sentence.replace(blankRegex, "________");
      promptText = `Complete the sentence: "${blanked}"`;
      correctAnswer = word.word;
      const seen = new Set([correctAnswer.toLowerCase()]);
      for (const c of candidates) {
        if (distractors.length >= 3) break;
        const k = c.word.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          distractors.push(c.word);
        }
      }
    } else if (actualType === "synonym") {
      correctAnswer = word.synonyms[0] ?? word.word;
      promptText = `Select the closest synonym for "${word.word}":`;
      const seen = new Set([correctAnswer.toLowerCase(), word.word.toLowerCase()]);
      for (const c of candidates) {
        if (distractors.length >= 3) break;
        const pick = c.synonyms[0] ?? c.word;
        const k = pick.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          distractors.push(pick);
        }
      }
    } else if (actualType === "antonym") {
      correctAnswer = word.antonyms[0] ?? word.word;
      promptText = `Select the antonym (opposite meaning) for "${word.word}":`;
      const seen = new Set([correctAnswer.toLowerCase(), word.word.toLowerCase()]);
      for (const c of candidates) {
        if (distractors.length >= 3) break;
        const pick = c.antonyms[0] ?? c.word;
        const k = pick.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          distractors.push(pick);
        }
      }
    } else {
      // identification clue
      promptText = `Identify the ${word.part_of_speech.toLowerCase()} described by: "${word.explanation || word.definition}"`;
      correctAnswer = word.word;
      const seen = new Set([correctAnswer.toLowerCase()]);
      for (const c of candidates) {
        if (distractors.length >= 3) break;
        const k = c.word.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          distractors.push(c.word);
        }
      }
    }

    if (distractors.length < 3) continue;
    const cleanExplanation = word.explanation
      ? word.explanation
      : word.definition.endsWith(".")
        ? word.definition
        : `${word.definition}.`;

    results.push({
      wordId: word.id,
      orderIndex: results.length,
      questionType: actualType,
      promptText,
      options: shuffleArray([correctAnswer, ...distractors]),
      correctAnswer,
      explanation: cleanExplanation
    });
  }

  return results;
}

export function calculateScorePercentage(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 10000) / 100;
}

export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? "");
  // Prevent CSV/spreadsheet formula injection (OWASP CWE-1236)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * RFC-4180 compliant minimal CSV parser (handles quoted commas & escaped quotes).
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i] ?? "";
    const next = csvText[i + 1] ?? "";
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || (ch === "\r" && next === "\n")) {
      if (ch === "\r") i++;
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v.length > 0)) rows.push(row);
  }
  return rows;
}

export const DIFFICULTY_RANK: Record<DifficultyLevel, number> = {
  Easy: 1,
  Medium: 2,
  Hard: 3
};

export const QUIZ_DIFFICULTY_OPTIONS: readonly QuizDifficulty[] = ["Easy", "Medium", "Hard", "Mixed"];
