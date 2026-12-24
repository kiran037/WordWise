import { z } from "zod";

/**
 * Strict Zod v4 schemas for ALL Gemini AI requests & structured outputs.
 * Never trust raw LLM output—every JSON response is parsed and validated here.
 */

export const LEARNING_LEVELS = [
  "Beginner",
  "Elementary",
  "Intermediate",
  "Upper Intermediate",
  "Advanced"
] as const;

export type LearningLevel = (typeof LEARNING_LEVELS)[number];

export const WRITING_MODES = [
  "Grammar Checker",
  "Sentence Improver",
  "Vocabulary Enhancer",
  "Paragraph Rewriter",
  "Formal Writing",
  "Casual Writing",
  "Academic Writing",
  "Professional Writing"
] as const;

export const CONVERSATION_SCENARIOS = [
  "Everyday conversation",
  "Ordering food",
  "Job interviews",
  "Office conversations",
  "Meeting new people",
  "Travel conversations",
  "Academic discussions",
  "Business communication",
  "Public speaking practice"
] as const;

// ---------------- Request Schemas ----------------

export const tutorChatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1, "Enter a message.").max(2000),
  learningLevel: z.enum(LEARNING_LEVELS).default("Intermediate"),
  mode: z.enum(["tutor", "conversation"]).default("tutor"),
  scenario: z.string().trim().max(80).optional()
});

export const explainWordRequestSchema = z.object({
  wordId: z.string().uuid().optional(),
  word: z.string().trim().min(1).max(80),
  level: z.enum(["simple", "normal", "advanced"]).default("normal")
});

export const checkSentenceRequestSchema = z.object({
  word: z.string().trim().min(1).max(80),
  sentence: z.string().trim().min(4, "Write a short sentence.").max(500)
});

export const writingAssistantRequestSchema = z.object({
  text: z.string().trim().min(3, "Enter at least a short sentence.").max(5000),
  mode: z.enum(WRITING_MODES).default("Grammar Checker"),
  level: z.enum(LEARNING_LEVELS).default("Intermediate")
});

export const smartQuizRequestSchema = z.object({
  topic: z.string().trim().max(120).optional(),
  categoryId: z.string().uuid().optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard", "Mixed"]).default("Mixed"),
  questionCount: z.number().int().min(3).max(15).default(5),
  questionType: z
    .enum([
      "mixed",
      "multiple_choice",
      "fill_in_blank",
      "synonym",
      "antonym",
      "sentence_completion",
      "contextual_usage",
      "definition_matching",
      "error_identification"
    ])
    .default("mixed"),
  focus: z
    .enum(["general", "learned", "bookmarked", "incorrect", "recent", "custom"])
    .default("general")
});

export const sentenceBuilderRequestSchema = z.object({
  word: z.string().trim().min(1).max(80),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).default("Medium"),
  context: z
    .enum([
      "Everyday conversation",
      "Academic writing",
      "Professional communication",
      "Formal writing",
      "Informal conversation"
    ])
    .default("Everyday conversation")
});

export const wordComparisonRequestSchema = z.object({
  words: z
    .array(z.string().trim().min(1).max(60))
    .min(2, "Provide at least 2 words to compare.")
    .max(4, "Compare up to 4 words at a time.")
});

export const wordDiscoveryRequestSchema = z.object({
  query: z.string().trim().min(4, "Describe the words you want to discover.").max(500),
  level: z.enum(LEARNING_LEVELS).default("Intermediate"),
  count: z.number().int().min(3).max(10).default(5)
});

export const dailyPlanRequestSchema = z.object({
  durationMinutes: z.number().int().min(10).max(120).default(20),
  difficulty: z.enum(["Easy", "Medium", "Hard", "Mixed"]).default("Mixed"),
  categories: z.array(z.string().trim().max(80)).max(5).default([]),
  wordGoal: z.number().int().min(1).max(20).default(5)
});

export const aiPreferencesSchema = z.object({
  proficiencyLevel: z.enum(LEARNING_LEVELS),
  explanationComplexity: z.enum(["simple", "normal", "advanced"]),
  learningGoals: z.array(z.string().trim().max(40)).max(6),
  preferredCategories: z.array(z.string().trim().max(80)).max(7),
  dailyStudyMinutes: z.number().int().min(5).max(180),
  correctionStyle: z.enum(["gentle", "balanced", "strict"])
});

export const conversationSummaryRequestSchema = z.object({
  conversationId: z.string().uuid()
});

// ---------------- Structured AI Output Schemas ----------------

export const aiWordExplanationSchema = z.object({
  word: z.string().min(1),
  simpleMeaning: z.string().min(1),
  detailedExplanation: z.string().min(1),
  easyDefinition: z.string().min(1),
  partOfSpeech: z.string().min(1),
  pronunciationGuidance: z.string().min(1),
  exampleSentences: z.array(z.string().min(3)).min(1).max(5),
  synonyms: z.array(z.string()).max(10),
  antonyms: z.array(z.string()).max(10),
  commonMistakes: z.array(z.string()).max(6),
  realWorldUsage: z.string().min(1),
  memoryTrick: z.string().min(1),
  similarWordsComparison: z.array(z.object({ word: z.string(), difference: z.string() })).max(6)
});

export const aiSentenceCheckSchema = z.object({
  isCorrect: z.boolean(),
  verdict: z.string().min(1),
  explanation: z.string().min(1),
  betterSentence: z.string().min(1),
  alternatives: z.array(z.string()).min(1).max(4)
});

export const aiWritingFeedbackSchema = z.object({
  originalText: z.string(),
  correctedText: z.string().min(1),
  mistakes: z
    .array(
      z.object({
        original: z.string(),
        correction: z.string(),
        reason: z.string()
      })
    )
    .max(20),
  grammarFeedback: z.string().min(1),
  vocabularySuggestions: z
    .array(z.object({ current: z.string(), suggested: z.string(), reason: z.string() }))
    .max(10),
  improvementTips: z.array(z.string()).max(6),
  preservedMeaningNote: z.string()
});

export const aiSmartQuizQuestionSchema = z
  .object({
    prompt: z.string().min(8),
    questionType: z.string().min(2),
    options: z.array(z.string().min(1)).length(4),
    correctAnswer: z.string().min(1),
    explanation: z.string().min(5),
    memoryTip: z.string().default(""),
    extraExample: z.string().default(""),
    targetWord: z.string().min(1)
  })
  .refine((q) => q.options.includes(q.correctAnswer), {
    message: "correctAnswer must exist inside options"
  })
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase().trim())).size === 4, {
    message: "All 4 quiz options must be unique"
  });

export const aiSmartQuizOutputSchema = z.object({
  title: z.string().min(2),
  questions: z.array(aiSmartQuizQuestionSchema).min(1).max(15)
});

export const aiInsightsOutputSchema = z.object({
  summary: z.string().min(1),
  strengths: z.array(z.string()).max(5),
  areasToImprove: z.array(z.string()).max(5),
  suggestedNextSteps: z.array(z.string()).max(5),
  recommendedWords: z.array(z.object({ word: z.string(), reason: z.string() })).max(6),
  recommendedRevision: z.array(z.string()).max(5)
});

export const aiConversationSummarySchema = z.object({
  overallSummary: z.string().min(1),
  grammarFeedback: z.array(z.string()).max(6),
  vocabularyFeedback: z.array(z.string()).max(6),
  sentenceImprovements: z.array(z.object({ original: z.string(), better: z.string() })).max(6),
  naturalExpressions: z.array(z.string()).max(6),
  commonMistakes: z.array(z.string()).max(5)
});

export const aiSentenceBuilderOutputSchema = z.object({
  word: z.string(),
  examples: z.array(z.object({ sentence: z.string(), context: z.string() })).min(3).max(6),
  fillBlankSentence: z.string().min(5),
  fillBlankAnswer: z.string().min(1),
  scrambledWords: z.array(z.string()).min(3),
  targetSentence: z.string().min(5)
});

export const aiWordComparisonOutputSchema = z.object({
  title: z.string(),
  words: z.array(
    z.object({
      word: z.string(),
      meaning: z.string(),
      partOfSpeech: z.string(),
      grammarNote: z.string(),
      example: z.string()
    })
  ).min(2).max(4),
  keyDifferences: z.array(z.string()).min(1).max(8),
  commonMistakes: z.array(z.string()).max(6),
  memoryTricks: z.array(z.string()).max(6),
  miniQuiz: z.object({
    question: z.string(),
    options: z.array(z.string()).length(4),
    correctAnswer: z.string(),
    explanation: z.string()
  })
});

export const aiWordDiscoveryOutputSchema = z.object({
  topicSummary: z.string(),
  words: z
    .array(
      z.object({
        word: z.string().min(1),
        meaning: z.string().min(1),
        pronunciation: z.string().default(""),
        partOfSpeech: z.string().min(1),
        exampleSentence: z.string().min(5),
        difficulty: z.enum(["Easy", "Medium", "Hard"]),
        synonyms: z.array(z.string()).max(6),
        antonyms: z.array(z.string()).max(6)
      })
    )
    .min(1)
    .max(10)
});

export const aiDailyPlanOutputSchema = z.object({
  summary: z.string().min(1),
  tasks: z
    .array(
      z.object({
        taskType: z.enum(["vocabulary", "revision", "quiz", "writing", "conversation"]),
        title: z.string().min(2),
        description: z.string().min(4),
        durationMinutes: z.number().int().min(1).max(120),
        targetHref: z.string().min(1)
      })
    )
    .min(2)
    .max(8)
});
