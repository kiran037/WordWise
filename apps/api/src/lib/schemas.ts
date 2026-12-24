import { z } from "zod";

export const DIFFICULTY_VALUES = [
  "Easy",
  "Medium",
  "Hard",
  "Beginner",
  "Elementary",
  "Intermediate",
  "Upper Intermediate",
  "Advanced"
] as const;

export const toggleWordSchema = z.object({
  wordId: z.string().uuid("Valid wordId UUID is required.")
});

export const profilePatchSchema = z.object({
  fullName: z.string().trim().min(2).max(120)
});

export const settingsPutSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  dailyGoal: z.number().int().min(1).max(100),
  preferredDifficulty: z.enum([...DIFFICULTY_VALUES, "Mixed"]),
  pronunciationRate: z.number().min(0.5).max(1.5).default(0.92),
  pronunciationAccent: z.enum(["en-US", "en-GB", "en-AU", "en-IN"]).default("en-US"),
  autoPlayAudio: z.boolean().default(false),
  notificationPreferences: z
    .object({
      daily_reminder: z.boolean().default(false),
      quiz_summary: z.boolean().default(true)
    })
    .default({ daily_reminder: false, quiz_summary: true })
});

export const feedbackCreateSchema = z.object({
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(4000)
});

export const feedbackAdminPatchSchema = z.object({
  status: z.enum(["open", "in_review", "resolved", "dismissed"]),
  internalNotes: z.string().trim().max(4000).default("")
});

export const quizStartSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  difficulty: z.enum([...DIFFICULTY_VALUES, "Mixed"]).default("Mixed"),
  questionCount: z.number().int().min(1).max(30).default(10),
  questionTypes: z
    .array(z.enum(["meaning", "word", "sentence", "synonym", "antonym", "identification"]))
    .min(1)
    .default(["meaning", "word", "sentence"]),
  source: z.enum(["all", "bookmarks", "seed"]).default("all")
});

export const quizAnswerSchema = z.object({
  questionId: z.string().uuid(),
  selectedAnswer: z.string().trim().min(1).max(600)
});

export const revisionReviewSchema = z.object({
  wordId: z.string().uuid(),
  rating: z.enum(["easy", "medium", "difficult"])
});

export const vocabWriteSchema = z.object({
  word: z.string().trim().min(1).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  definition: z.string().trim().min(5).max(500),
  detailedDefinition: z.string().trim().max(2000).default(""),
  explanation: z.string().trim().max(1000).default(""),
  pronunciation: z.string().trim().max(100).default(""),
  partOfSpeech: z.string().trim().min(2).max(40),
  exampleSentence: z.string().trim().min(5).max(500),
  extraExamples: z.array(z.string().trim().min(1).max(500)).max(5).default([]),
  synonyms: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  antonyms: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  difficulty: z.enum(DIFFICULTY_VALUES),
  status: z.enum(["published", "draft", "archived"]).default("published"),
  categoryId: z.string().uuid()
});

export const categoryWriteSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(400).default(""),
  icon: z.string().trim().min(1).max(40).default("book-open"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#4f46e5"),
  displayOrder: z.number().int().min(0).max(999).default(0),
  isVisible: z.boolean().default(true)
});

export const userStatusPatchSchema = z.object({
  status: z.enum(["active", "suspended"])
});

export const roleChangeSchema = z.object({
  targetUserId: z.string().uuid(),
  roleName: z.enum(["student", "admin", "super_admin"])
});

export const platformSettingPutSchema = z.object({
  key: z.enum([
    "registration_enabled",
    "default_daily_goal",
    "maintenance_mode",
    "quiz_default_count",
    "gemini_model"
  ]),
  value: z.union([z.boolean(), z.number(), z.string().max(120)])
});

export const aiFeaturePatchSchema = z.object({
  enabled: z.boolean(),
  dailyLimitPerUser: z.number().int().min(1).max(500),
  maxInputChars: z.number().int().min(100).max(16000)
});

export const aiTutorSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(3000),
  level: z
    .enum(["Beginner", "Elementary", "Intermediate", "Upper Intermediate", "Advanced"])
    .default("Intermediate")
});

export const aiExplainSchema = z.object({
  word: z.string().trim().min(1).max(80),
  level: z.enum(["simple", "normal", "advanced"]).default("normal")
});

export const aiWritingSchema = z.object({
  text: z.string().trim().min(5).max(4000),
  mode: z
    .enum([
      "grammar",
      "sentence_improver",
      "vocabulary_enhancer",
      "paragraph_rewriter",
      "formal",
      "casual",
      "academic",
      "professional"
    ])
    .default("grammar")
});

export const aiSmartQuizSchema = z.object({
  questionCount: z.number().int().min(3).max(15).default(5),
  difficulty: z.enum(DIFFICULTY_VALUES).default("Intermediate"),
  questionType: z.string().trim().max(40).default("mixed"),
  topic: z.string().trim().max(120).optional()
});

export const aiSentenceBuilderSchema = z.object({
  word: z.string().trim().min(1).max(80),
  level: z
    .enum(["Beginner", "Elementary", "Intermediate", "Upper Intermediate", "Advanced"])
    .default("Intermediate")
});

export const aiCompareSchema = z.object({
  wordA: z.string().trim().min(1).max(80),
  wordB: z.string().trim().min(1).max(80)
});

export const aiSentenceCheckSchema = z.object({
  word: z.string().trim().min(1).max(80),
  sentence: z.string().trim().min(4).max(500)
});

export const aiDiscoverySchema = z.object({
  theme: z.string().trim().min(2).max(120),
  level: z
    .enum(["Beginner", "Elementary", "Intermediate", "Upper Intermediate", "Advanced"])
    .default("Intermediate")
});

export const aiExplainerOutputSchema = z.object({
  simpleMeaning: z.string(),
  detailedExplanation: z.string(),
  easyDefinition: z.string(),
  pronunciationGuide: z.string(),
  examples: z.array(z.string()).min(1).max(5),
  synonyms: z.array(z.string()).max(8),
  antonyms: z.array(z.string()).max(8),
  commonMistakes: z.string(),
  mnemonic: z.string()
});

export const aiWritingOutputSchema = z.object({
  correctedText: z.string(),
  overallFeedback: z.string(),
  mistakes: z
    .array(
      z.object({
        original: z.string(),
        correction: z.string(),
        explanation: z.string()
      })
    )
    .max(20),
  vocabularySuggestions: z.array(z.string()).max(8)
});

export const aiSmartQuizOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        prompt: z.string().min(5),
        questionType: z.enum(["meaning", "word", "sentence", "synonym", "antonym", "identification"]).default("meaning"),
        options: z.array(z.string().min(1)).length(4),
        correctAnswer: z.string().min(1),
        explanation: z.string().min(5)
      })
    )
    .min(1)
    .max(15)
});
