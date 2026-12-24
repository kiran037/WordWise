/**
 * WordWise 2.0 — Typed Service Layer Contracts (implemented in Phase 2)
 * Keeping interfaces centralized prevents business logic from leaking into page components.
 */

export type { AuditEventInput } from "./audit.service";
export { recordAdminAuditLog } from "./audit.service";

export interface VocabularyQueryOptions {
  search?: string;
  categorySlug?: string;
  difficulty?: "Easy" | "Medium" | "Hard";
  sort?: "az" | "za" | "difficulty";
  limit?: number;
  offset?: number;
}

export interface QuizSubmissionInput {
  quizType: "standard" | "mixed" | "category" | "ai_generated";
  difficulty: "Easy" | "Medium" | "Hard" | "Mixed";
  timeTakenSeconds: number;
  answers: Array<{
    wordId: string | null;
    questionType: "meaning" | "word" | "sentence" | "synonym" | "antonym";
    promptText: string;
    selectedAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
  }>;
}
