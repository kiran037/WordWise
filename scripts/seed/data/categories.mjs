/**
 * Canonical 10-category taxonomy for WordWise 2.0.
 * Preserves legacy slugs (daily-english, professional-english, commonly-confused-words)
 * while cleanly supporting all 10 Prompt 4 recommended categories.
 */
export const SEED_CATEGORIES = [
  {
    name: "Daily English",
    slug: "daily-english",
    description: "Practical, high-frequency words used in everyday life, home, travel, and routines.",
    icon: "sun",
    color: "#4f46e5",
    displayOrder: 1,
    isVisible: true
  },
  {
    name: "Business English",
    slug: "business-english",
    description: "Essential terms for commerce, finance, strategy, meetings, and entrepreneurship.",
    icon: "trending-up",
    color: "#0284c7",
    displayOrder: 2,
    isVisible: true
  },
  {
    name: "Academic Vocabulary",
    slug: "academic-vocabulary",
    description: "Scholarly terms for essays, research papers, lectures, and critical analysis.",
    icon: "graduation-cap",
    color: "#7c3aed",
    displayOrder: 3,
    isVisible: true
  },
  {
    name: "Advanced English",
    slug: "advanced-english",
    description: "Nuanced, literary, and high-precision words for upper-level fluency.",
    icon: "sparkles",
    color: "#9333ea",
    displayOrder: 4,
    isVisible: true
  },
  {
    name: "Idioms and Phrases",
    slug: "idioms-and-phrases",
    description: "Common English idiomatic expressions with literal origins and natural usage.",
    icon: "message-circle",
    color: "#ea580c",
    displayOrder: 5,
    isVisible: true
  },
  {
    name: "Synonyms and Antonyms",
    slug: "synonyms-and-antonyms",
    description: "Precision word pairs that expand expression and sharpen contrast in writing.",
    icon: "arrow-left-right",
    color: "#0d9488",
    displayOrder: 6,
    isVisible: true
  },
  {
    name: "Commonly Confused Words",
    slug: "commonly-confused-words",
    description: "Frequently mixed-up homophones, look-alikes, and near-synonyms with clear distinctions.",
    icon: "shuffle",
    color: "#d97706",
    displayOrder: 7,
    isVisible: true
  },
  {
    name: "Communication and Conversation",
    slug: "communication-and-conversation",
    description: "Words that help you explain ideas clearly, persuade listeners, and converse naturally.",
    icon: "message-square",
    color: "#059669",
    displayOrder: 8,
    isVisible: true
  },
  {
    name: "Emotions and Personality",
    slug: "emotions-and-personality",
    description: "Expressive vocabulary for feelings, character traits, mindset, and attitudes.",
    icon: "heart",
    color: "#e11d48",
    displayOrder: 9,
    isVisible: true
  },
  {
    name: "Professional English",
    slug: "professional-english",
    description: "Workplace vocabulary for collaboration, leadership, emails, and project delivery.",
    icon: "briefcase",
    color: "#2563eb",
    displayOrder: 10,
    isVisible: true
  }
];
