import { z } from "zod";

/**
 * Centralized Zod v4 validation schemas shared by forms, Server Actions, and Route Handlers.
 */

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password is too long.")
  .regex(/[A-Za-z]/, "Password must include at least one letter.")
  .regex(/[0-9]/, "Password must include at least one number.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.")
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match."
  });

export const forgotPasswordSchema = z.object({
  email: emailSchema
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match."
  });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Name must be at least 2 characters.").max(120)
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required.").max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens.")
    .min(2)
    .max(80),
  description: z.string().trim().max(400).default(""),
  icon: z.string().trim().min(1).max(40).default("book-open"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code.")
    .default("#4f46e5"),
  isVisible: z.boolean().default(true)
});

export const vocabularyWordSchema = z.object({
  word: z.string().trim().min(1, "Word is required.").max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens only.")
    .optional(),
  definition: z.string().trim().min(5, "Definition is required.").max(500),
  explanation: z.string().trim().max(1000).default(""),
  pronunciation: z.string().trim().max(100).default(""),
  partOfSpeech: z.string().trim().min(2, "Part of speech is required.").max(40),
  exampleSentence: z.string().trim().min(5, "Example sentence is required.").max(500),
  extraExamples: z.array(z.string().trim().min(1).max(500)).max(5).default([]),
  synonyms: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  antonyms: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  imageUrl: z
    .string()
    .trim()
    .max(512)
    .refine(
      (v) => v === "" || v.startsWith("https://") || v.startsWith("/"),
      "Image URL must be https:// or a local path."
    )
    .optional()
    .transform((v) => (v ? v : null)),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  status: z.enum(["published", "draft", "archived"]).default("published"),
  categoryId: z.string().uuid("Select a valid category.")
});

export const quizConfigSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard", "Mixed"]).default("Mixed"),
  questionCount: z.number().int().min(1).max(30).default(10),
  questionTypes: z
    .array(z.enum(["meaning", "word", "sentence", "synonym", "antonym", "identification"]))
    .min(1)
    .default(["meaning", "word", "sentence"]),
  source: z.enum(["all", "bookmarks", "retry_incorrect"]).default("all"),
  sourceAttemptId: z.string().uuid().optional()
});

export const quizAnswerSchema = z.object({
  attemptId: z.string().uuid(),
  questionId: z.string().uuid(),
  selectedAnswer: z.string().min(1, "Please select an answer.").max(600)
});

export const userSettingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  dailyGoal: z.number().int().min(1).max(100),
  preferredDifficulty: z.enum(["Easy", "Medium", "Hard", "Mixed"]),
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

export const roleAssignmentSchema = z.object({
  targetUserId: z.string().uuid(),
  roleName: z.enum(["student", "admin", "super_admin"])
});

export const accountStatusSchema = z.object({
  targetUserId: z.string().uuid(),
  status: z.enum(["active", "suspended"])
});

export const feedbackSchema = z.object({
  subject: z.string().trim().min(3, "Subject is too short.").max(160),
  message: z.string().trim().min(10, "Please share at least 10 characters.").max(4000)
});

export const feedbackUpdateSchema = z.object({
  feedbackId: z.string().uuid(),
  status: z.enum(["open", "in_review", "resolved", "dismissed"]),
  internalNotes: z.string().trim().max(4000).default("")
});

export const platformSettingSchema = z.object({
  key: z.enum([
    "registration_enabled",
    "default_daily_goal",
    "maintenance_mode",
    "quiz_default_count"
  ]),
  value: z.union([z.boolean(), z.number().int().min(1).max(100)])
});

export const legacyMigrationSchema = z.object({
  learnedLegacyIds: z.array(z.number().int().positive()).max(500).default([]),
  bookmarkedLegacyIds: z.array(z.number().int().positive()).max(500).default([]),
  quizHistory: z
    .array(
      z.object({
        date: z.string().min(1),
        score: z.number().int().min(0),
        total: z.number().int().positive(),
        difficulty: z.enum(["Easy", "Medium", "Hard", "Mixed"]).default("Mixed")
      })
    )
    .max(200)
    .default([]),
  theme: z.enum(["light", "dark"]).optional()
});
