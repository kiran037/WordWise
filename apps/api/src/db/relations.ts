import { relations } from "drizzle-orm";
import { permissions, rolePermissions, roles, userRoles } from "./schema/auth-rbac.js";
import {
  bookmarks,
  userProgress,
  vocabularyCategories,
  vocabularyWords,
  wordOfTheDay
} from "./schema/vocabulary.js";
import { quizAttempts, quizQuestions, quizSeedQuestions } from "./schema/quizzes.js";
import {
  aiConversations,
  aiFeatureConfig,
  aiGeneratedContent,
  aiMessages,
  aiPromptVersions,
  dailyLearningPlans,
  dailyLearningTasks,
  wordReviewHistory,
  wordReviewSchedules
} from "./schema/ai.js";

export const rolesRelations = relations(roles, ({ many }) => ({
  rolePermissions: many(rolePermissions),
  userRoles: many(userRoles)
}));

export const permissionsRelations = relations(permissions, ({ many }) => ({
  rolePermissions: many(rolePermissions)
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, { fields: [rolePermissions.roleId], references: [roles.id] }),
  permission: one(permissions, {
    fields: [rolePermissions.permissionId],
    references: [permissions.id]
  })
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] })
}));

export const vocabularyCategoriesRelations = relations(vocabularyCategories, ({ many }) => ({
  words: many(vocabularyWords),
  quizAttempts: many(quizAttempts),
  quizSeedQuestions: many(quizSeedQuestions)
}));

export const vocabularyWordsRelations = relations(vocabularyWords, ({ one, many }) => ({
  category: one(vocabularyCategories, {
    fields: [vocabularyWords.categoryId],
    references: [vocabularyCategories.id]
  }),
  progress: many(userProgress),
  bookmarks: many(bookmarks),
  wotdEntries: many(wordOfTheDay),
  quizQuestions: many(quizQuestions),
  quizSeedQuestions: many(quizSeedQuestions),
  reviewSchedules: many(wordReviewSchedules),
  reviewHistory: many(wordReviewHistory),
  aiGeneratedContent: many(aiGeneratedContent)
}));

export const wordOfTheDayRelations = relations(wordOfTheDay, ({ one }) => ({
  word: one(vocabularyWords, { fields: [wordOfTheDay.wordId], references: [vocabularyWords.id] })
}));

export const userProgressRelations = relations(userProgress, ({ one }) => ({
  word: one(vocabularyWords, { fields: [userProgress.wordId], references: [vocabularyWords.id] })
}));

export const bookmarksRelations = relations(bookmarks, ({ one }) => ({
  word: one(vocabularyWords, { fields: [bookmarks.wordId], references: [vocabularyWords.id] })
}));

export const quizAttemptsRelations = relations(quizAttempts, ({ one, many }) => ({
  category: one(vocabularyCategories, {
    fields: [quizAttempts.categoryId],
    references: [vocabularyCategories.id]
  }),
  questions: many(quizQuestions)
}));

export const quizQuestionsRelations = relations(quizQuestions, ({ one }) => ({
  attempt: one(quizAttempts, {
    fields: [quizQuestions.quizAttemptId],
    references: [quizAttempts.id]
  }),
  word: one(vocabularyWords, { fields: [quizQuestions.wordId], references: [vocabularyWords.id] })
}));

export const quizSeedQuestionsRelations = relations(quizSeedQuestions, ({ one }) => ({
  word: one(vocabularyWords, {
    fields: [quizSeedQuestions.wordId],
    references: [vocabularyWords.id]
  }),
  category: one(vocabularyCategories, {
    fields: [quizSeedQuestions.categoryId],
    references: [vocabularyCategories.id]
  })
}));

export const aiConversationsRelations = relations(aiConversations, ({ many }) => ({
  messages: many(aiMessages)
}));

export const aiMessagesRelations = relations(aiMessages, ({ one }) => ({
  conversation: one(aiConversations, {
    fields: [aiMessages.conversationId],
    references: [aiConversations.id]
  })
}));

export const aiFeatureConfigRelations = relations(aiFeatureConfig, ({ many }) => ({
  promptVersions: many(aiPromptVersions)
}));

export const aiPromptVersionsRelations = relations(aiPromptVersions, ({ one }) => ({
  feature: one(aiFeatureConfig, {
    fields: [aiPromptVersions.featureKey],
    references: [aiFeatureConfig.featureKey]
  })
}));

export const aiGeneratedContentRelations = relations(aiGeneratedContent, ({ one }) => ({
  word: one(vocabularyWords, {
    fields: [aiGeneratedContent.wordId],
    references: [vocabularyWords.id]
  })
}));

export const wordReviewSchedulesRelations = relations(wordReviewSchedules, ({ one }) => ({
  word: one(vocabularyWords, {
    fields: [wordReviewSchedules.wordId],
    references: [vocabularyWords.id]
  })
}));

export const wordReviewHistoryRelations = relations(wordReviewHistory, ({ one }) => ({
  word: one(vocabularyWords, {
    fields: [wordReviewHistory.wordId],
    references: [vocabularyWords.id]
  })
}));

export const dailyLearningPlansRelations = relations(dailyLearningPlans, ({ many }) => ({
  tasks: many(dailyLearningTasks)
}));

export const dailyLearningTasksRelations = relations(dailyLearningTasks, ({ one }) => ({
  plan: one(dailyLearningPlans, {
    fields: [dailyLearningTasks.planId],
    references: [dailyLearningPlans.id]
  })
}));
