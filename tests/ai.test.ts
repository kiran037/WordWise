import test from "node:test";
import assert from "node:assert/strict";

import { calculateNextReviewSchedule } from "../src/lib/ai/spaced-repetition.ts";
import {
  aiSmartQuizQuestionSchema,
  aiWordComparisonOutputSchema,
  tutorChatRequestSchema,
  writingAssistantRequestSchema
} from "../src/lib/ai/schemas.ts";

test("SM-2 spaced repetition increases intervals on easy/medium and resets on difficult", () => {
  const now = new Date("2026-12-24T00:00:00.000Z");
  const initial = { easeFactor: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 };

  const easy1 = calculateNextReviewSchedule(initial, "easy", now);
  assert.equal(easy1.intervalDays, 3);
  assert.equal(easy1.repetitions, 1);
  assert.equal(easy1.nextReviewAt, "2026-12-27T00:00:00.000Z");

  const easy2 = calculateNextReviewSchedule(easy1, "easy", now);
  assert.equal(easy2.intervalDays, 7);
  assert.equal(easy2.repetitions, 2);

  const easy3 = calculateNextReviewSchedule(easy2, "easy", now);
  assert.ok(easy3.intervalDays > 7);

  const lapse = calculateNextReviewSchedule(easy3, "difficult", now);
  assert.equal(lapse.intervalDays, 1);
  assert.equal(lapse.repetitions, 0);
  assert.equal(lapse.lapses, 1);
});

test("aiSmartQuizQuestionSchema accepts valid questions and rejects duplicates or wrong answers", () => {
  const valid = aiSmartQuizQuestionSchema.safeParse({
    prompt: 'What is the meaning of "Eloquent"?',
    questionType: "multiple_choice",
    options: ["Fluent", "Silent", "Rigid", "Unclear"],
    correctAnswer: "Fluent",
    explanation: "Eloquent means fluent and persuasive.",
    targetWord: "Eloquent"
  });
  assert.equal(valid.success, true);

  const dup = aiSmartQuizQuestionSchema.safeParse({
    prompt: 'What is the meaning of "Eloquent"?',
    questionType: "multiple_choice",
    options: ["Fluent", "fluent", "Rigid", "Unclear"],
    correctAnswer: "Fluent",
    explanation: "Duplicate option should fail.",
    targetWord: "Eloquent"
  });
  assert.equal(dup.success, false);

  const mismatch = aiSmartQuizQuestionSchema.safeParse({
    prompt: 'What is the meaning of "Eloquent"?',
    questionType: "multiple_choice",
    options: ["Fluent", "Silent", "Rigid", "Unclear"],
    correctAnswer: "NotInList",
    explanation: "Missing answer should fail.",
    targetWord: "Eloquent"
  });
  assert.equal(mismatch.success, false);
});

test("AI request schemas reject empty and oversized payloads", () => {
  assert.equal(tutorChatRequestSchema.safeParse({ message: "" }).success, false);
  assert.equal(tutorChatRequestSchema.safeParse({ message: "a".repeat(2500) }).success, false);
  assert.equal(tutorChatRequestSchema.safeParse({ message: "Explain 'resilient'" }).success, true);

  assert.equal(writingAssistantRequestSchema.safeParse({ text: "Hi" }).success, false);
  assert.equal(
    writingAssistantRequestSchema.safeParse({ text: "I goes to school yesterday." }).success,
    true
  );

  assert.equal(
    aiWordComparisonOutputSchema.safeParse({ title: "x", words: [] }).success,
    false
  );
});
