import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import type {
  adminAuditLogs,
  aiConversations,
  aiFeatureConfig,
  aiMessages,
  bookmarks,
  dailyLearningPlans,
  feedback,
  permissions,
  platformSettings,
  profiles,
  quizAttempts,
  quizQuestions,
  quizSeedQuestions,
  roles,
  userProgress,
  userRoles,
  userSettings,
  vocabularyCategories,
  vocabularyWords,
  wordOfTheDay,
  wordReviewSchedules
} from "./schema/index.js";

export type Profile = InferSelectModel<typeof profiles>;
export type Role = InferSelectModel<typeof roles>;
export type Permission = InferSelectModel<typeof permissions>;
export type UserRole = InferSelectModel<typeof userRoles>;
export type VocabularyCategory = InferSelectModel<typeof vocabularyCategories>;
export type NewVocabularyCategory = InferInsertModel<typeof vocabularyCategories>;
export type VocabularyWord = InferSelectModel<typeof vocabularyWords>;
export type NewVocabularyWord = InferInsertModel<typeof vocabularyWords>;
export type WordOfTheDay = InferSelectModel<typeof wordOfTheDay>;
export type UserProgress = InferSelectModel<typeof userProgress>;
export type Bookmark = InferSelectModel<typeof bookmarks>;
export type QuizAttempt = InferSelectModel<typeof quizAttempts>;
export type QuizQuestion = InferSelectModel<typeof quizQuestions>;
export type QuizSeedQuestion = InferSelectModel<typeof quizSeedQuestions>;
export type UserSettings = InferSelectModel<typeof userSettings>;
export type Feedback = InferSelectModel<typeof feedback>;
export type AdminAuditLog = InferSelectModel<typeof adminAuditLogs>;
export type PlatformSetting = InferSelectModel<typeof platformSettings>;
export type AiConversation = InferSelectModel<typeof aiConversations>;
export type AiMessage = InferSelectModel<typeof aiMessages>;
export type AiFeatureConfig = InferSelectModel<typeof aiFeatureConfig>;
export type WordReviewSchedule = InferSelectModel<typeof wordReviewSchedules>;
export type DailyLearningPlan = InferSelectModel<typeof dailyLearningPlans>;
