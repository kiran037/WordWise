/**
 * WordWise 2.0 — Updated Strict TypeScript Database Interfaces
 * Matches supabase/migrations/001..005.
 */

export type AccountStatus = "active" | "suspended" | "pending";
export type DifficultyLevel = "Easy" | "Medium" | "Hard";
export type QuizDifficulty = DifficultyLevel | "Mixed";
export type QuizType = "standard" | "mixed" | "category" | "ai_generated";
export type QuizStatus = "in_progress" | "completed";
export type QuestionType =
  | "meaning"
  | "word"
  | "sentence"
  | "synonym"
  | "antonym"
  | "identification";
export type WordStatus = "published" | "draft" | "archived";
export type ThemePreference = "light" | "dark" | "system";
export type PronunciationAccent = "en-US" | "en-GB" | "en-AU" | "en-IN";
export type FeedbackStatus = "open" | "in_review" | "resolved" | "dismissed";

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface RoleRow {
  id: string;
  name: "student" | "admin" | "super_admin";
  description: string;
  created_at: string;
}

export interface PermissionRow {
  id: string;
  name: string;
  description: string;
}

export interface RolePermissionRow {
  id: string;
  role_id: string;
  permission_id: string;
}

export interface UserRoleRow {
  id: string;
  user_id: string;
  role_id: string;
  assigned_by: string | null;
  assigned_at: string;
}

export interface VocabularyCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

export interface VocabularyWordRow {
  id: string;
  legacy_id: number | null;
  slug: string | null;
  word: string;
  definition: string;
  explanation: string;
  pronunciation: string;
  part_of_speech: string;
  example_sentence: string;
  extra_examples: string[];
  synonyms: string[];
  antonyms: string[];
  image_url: string | null;
  difficulty: DifficultyLevel;
  status: WordStatus;
  category_id: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface VocabularyWordWithCategory extends VocabularyWordRow {
  category: Pick<VocabularyCategoryRow, "id" | "name" | "slug" | "icon" | "color"> | null;
}

export interface UserProgressRow {
  id: string;
  user_id: string;
  word_id: string;
  is_learned: boolean;
  times_reviewed: number;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookmarkRow {
  id: string;
  user_id: string;
  word_id: string;
  created_at: string;
}

export interface QuizAttemptRow {
  id: string;
  user_id: string;
  quiz_type: QuizType;
  category_id: string | null;
  difficulty: QuizDifficulty;
  question_types: QuestionType[];
  status: QuizStatus;
  total_questions: number;
  correct_answers: number;
  incorrect_answers: number;
  score_percentage: number;
  time_taken: number;
  started_at: string;
  completed_at: string | null;
}

export interface QuizQuestionRow {
  id: string;
  quiz_attempt_id: string;
  word_id: string | null;
  order_index: number;
  question_type: QuestionType;
  prompt_text: string;
  options: string[];
  selected_answer: string | null;
  correct_answer: string;
  explanation: string;
  is_correct: boolean | null;
  answered_at: string | null;
}

/** Public view sent to browser BEFORE a question is answered (never exposes correct_answer!). */
export interface PublicQuizQuestion {
  id: string;
  orderIndex: number;
  questionType: QuestionType;
  promptText: string;
  options: string[];
  selectedAnswer: string | null;
  answered: boolean;
  /** Populated ONLY after the question has been submitted on the server. */
  isCorrect?: boolean | null;
  correctAnswer?: string;
  explanation?: string;
}

export interface UserSettingsRow {
  id: string;
  user_id: string;
  theme: ThemePreference;
  daily_goal: number;
  preferred_difficulty: QuizDifficulty;
  pronunciation_rate: number;
  pronunciation_accent: PronunciationAccent;
  auto_play_audio: boolean;
  notification_preferences: Record<string, boolean>;
  created_at: string;
  updated_at: string;
}

export interface UserActivityRow {
  id: string;
  user_id: string;
  activity_type: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface FeedbackRow {
  id: string;
  user_id: string | null;
  subject: string;
  message: string;
  status: FeedbackStatus;
  internal_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAuditLogRow {
  id: string;
  actor_user_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PlatformSettingRow {
  key: string;
  value: unknown;
  description: string;
  updated_by: string | null;
  updated_at: string;
}
