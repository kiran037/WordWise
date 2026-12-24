# WordWise AI Features Reference

| Feature | Route | Key Capabilities |
| --- | --- | --- |
| **AI English Tutor** | `/ai/tutor` | Persistent conversations, 5 learning levels, suggested prompts, copy responses, level-aware teacher guidance |
| **AI Vocabulary Explainer** | `/vocabulary/[slug]` | Simple/normal/advanced explanations, 3 examples, mistakes, memory trick, sentence checker, cached in DB |
| **AI Writing Assistant** | `/ai/writing` | 8 modes (Grammar Checker, Sentence Improver, Vocabulary Enhancer, Paragraph Rewriter, Formal, Casual, Academic, Professional) |
| **AI Smart Quiz Generator** | `/ai/smart-quiz` | Personalized focus (learned/bookmarked/incorrect/topic), 8 formats, strict Zod validation, server-graded |
| **AI Learning Insights** | `/dashboard` | Analyzes real student DB stats into strengths, focus areas, and next steps |
| **Smart Revision (SRS)** | `/revision` | Deterministic SM-2 scheduler (`easy`/`medium`/`difficult`), history & next review date |
| **Conversation Practice** | `/ai/conversation` | 9 realistic text-based role-play scenarios + end-of-session feedback summary |
| **Sentence Builder** | `/ai/sentence-builder` | 5 contextual examples, fill-in-the-blank drill, and word scramble exercise |
| **Word Comparison** | `/ai/word-comparison` | Side-by-side comparison of 2–4 confusing words, memory tricks & mini-quiz (cached) |
| **Word Discovery** | `/ai/word-discovery` | Natural-language discovery; saved drafts require admin review before entering global library |
| **Daily Learning Plan** | `/ai/daily-plan` | Realistic daily tasks matching chosen duration budget with completion checkboxes |
| **Admin AI Management** | `/admin/ai` | Usage analytics, token/cost estimates, model switcher, per-feature limits, draft approvals |
