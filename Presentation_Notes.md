# WordWise — Presentation Speaker Notes (14 Slides)

These speaker notes accompany [WordWise_Project_Presentation.pptx](WordWise_Project_Presentation.pptx). Each section takes roughly 30–60 seconds to present (~8–10 minutes total, leaving time for a live demo and Q&A).

---

## Slide 1 — Title Slide
- Good morning/afternoon everyone. Today I am presenting **WordWise – English Vocabulary Learning Platform**, a college academic project.
- WordWise is a modern, browser-based web application built using pure HTML5, CSS3, Vanilla JavaScript (ES6+), and Browser Local Storage.
- *(Before presenting: replace `[Student Name]`, `[Roll Number]`, `[Course / Branch]`, and `[2026–2027]` in PowerPoint with your actual details.)*

## Slide 2 — Introduction
- WordWise makes English vocabulary building structured, interactive, and measurable right inside any web browser—with no backend, database setup, or paid APIs required.
- Its purpose is to help students strengthen reading, academic writing, exam readiness, and everyday communication through context-rich word cards, daily spotlights, and active recall quizzes.
- Key project numbers verified directly from the codebase: **112 curated words**, **7 categories** (16 words each), **3 quiz formats**, and **0 external APIs required**.

## Slide 3 — Problem Statement
- Most learners rely on static word lists or notebooks, which lead to four common issues: passive memorization without context, uncertainty about pronunciation, inconsistent study habits, and no visible progress tracking.
- The comparison table shows how WordWise addresses each gap: replacing flat definitions with explanations and examples, adding IPA phonetics plus built-in speech playback, rotating a daily Word of the Day, and tracking progress automatically in Local Storage.

## Slide 4 — Project Objectives
- We designed WordWise around five concrete objectives:
  1. Build a curated, accurate vocabulary library across practical topics.
  2. Encourage consistent daily habits through a deterministic Word of the Day.
  3. Reinforce retention with randomized multi-format quizzes.
  4. Provide honest, dynamically calculated progress analytics.
  5. Maintain an accessible, responsive, zero-setup user experience.

## Slide 5 — Technology Stack
- We intentionally avoided heavy frameworks and servers to keep the code transparent, lightweight, and easy to run anywhere.
- **HTML5** provides semantic landmarks, modals, and accessible forms.
- **CSS3** powers custom-property theming (light and dark), responsive Grid/Flexbox layouts, and smooth transitions.
- **Vanilla JavaScript (ES6+)** drives routing, filtering, the Fisher–Yates quiz engine, SVG chart rendering, and live stats.
- **Browser Local Storage** stores progress privately on the user's device, while **Git/GitHub** and **GitHub Pages** handle version control and static hosting.

## Slide 6 — System Architecture
- WordWise uses a clean three-layer client-side architecture:
  - **Layer 1 (UI & Assets):** `index.html`, `css/style.css`, and `assets/images/logo.svg`.
  - **Layer 2 (Modular JS Logic):** 8 focused modules (`app.js`, `dashboard.js`, `vocabulary.js`, `quiz.js`, `progress.js`, `settings.js`, `ui.js`, and `icons.js`) organized under a single `window.WordWise` namespace.
  - **Layer 3 (Data & Storage):** `js/data.js` holds the 112 vocabulary entries and Word of the Day selector; `js/storage.js` wraps `localStorage` safely alongside optional browser Web Speech and Clipboard APIs.
- Standard ordered `<script>` tags ensure WordWise runs smoothly both via double-click (`file://`) and on static web hosts without CORS errors.

## Slide 7 — Application Dashboard
- This is an actual screenshot of the WordWise dashboard captured in Chrome.
- Learners immediately see today's deterministic **Word of the Day**, four live KPI cards (**112 Total Words**, **Words Learned**, **Quizzes Attempted**, **Average Score**), an SVG mastery ring broken down by Easy (39), Medium (42), and Hard (31), and recent quiz activity.
- *(Presenter note: sample progress data was populated in a temporary browser profile strictly to illustrate active charts and metrics in these screenshots.)*

## Slide 8 — Vocabulary Library & Word Details
- These real screenshots show the **Vocabulary Library** grid and the **Word Detail Modal** (featuring *"Eloquent"*).
- All 112 words span 7 categories (*Daily English*, *Academic English*, *Professional English*, *Advanced Vocabulary*, *Personality and Emotions*, *Communication*, and *Commonly Confused Words*—16 words each).
- Users can search instantly by word, meaning, explanation, or category; combine category, difficulty, and status filters (`All`, `Learned`, `Bookmarked`, `To Learn`); sort A→Z, Z→A, or by difficulty; toggle grid/list views; and click **Listen**, **Copy Word**, **Mark as Learned**, or **Bookmark**.

## Slide 9 — Interactive Quiz System
- These screenshots show an active quiz question and the immediate color-coded feedback state after submission.
- Learners can configure **5, 10, 15, or 20 questions** and pick **Easy, Medium, Hard, or Mixed** difficulty.
- Questions rotate across three formats: *Meaning Match*, *Word Recall*, and *Sentence Completion* (all 112 example sentences contain their target word verbatim).
- The engine uses the Fisher–Yates shuffle to guarantee zero duplicate questions or options, blocks empty submissions, calculates exact percentages (e.g., 8/10 = 80%), saves results to history, and supports keyboard shortcuts (`1–4` and `Enter`).

## Slide 10 — Progress Tracking & Analytics
- Every metric on the Progress Tracking page is calculated live from Local Storage—never hardcoded.
- It features a custom offline **SVG score trend chart** showing the last 10 quiz attempts, live **category mastery progress bars** for all 7 topics, and a full **quiz history table**.
- When no quizzes have been attempted yet, clean empty states guide the user to start their first quiz instead of showing misleading zeroes.

## Slide 11 — Additional Implemented Features
- Here you can see actual screenshots of **Dark Theme** on desktop and the **Responsive Mobile layout** (`390×844`).
- Key polish features genuinely implemented in the codebase include:
  - Light/Dark theme persistence with a pre-paint script to prevent flicker.
  - WCAG AA contrast (`>= 4.5:1`) verified across all 24 color pairs.
  - Collapsible desktop sidebar with hover/focus tooltips and mobile drawer with `Escape` and resize scroll-lock handling.
  - Keyboard shortcuts (`/` search, `1–4` & `Enter` quiz, `Escape` modals/drawer) and semantic card buttons.
  - Built-in **Web Speech API** pronunciation playback with graceful fallback.

## Slide 12 — Data Management & Local Storage
- All data stays private inside the browser across five exact `localStorage` keys shown in the table: `wordwise_learned_words`, `wordwise_bookmarked_words`, `wordwise_quiz_history`, `wordwise_theme`, and `wordwise_preferences`.
- `js/storage.js` wraps every read/write in `try/catch` blocks to recover cleanly from corrupt JSON and sanitizes stored IDs against the active 112-word list.
- Settings includes four granular reset actions (*Reset Progress*, *Clear Quiz History*, *Clear Bookmarks*, *Reset All Data*), each guarded by a custom confirmation modal dialog.

## Slide 13 — Testing, Deployment & Future Scope
- **Testing & Validation (Completed):** All 10 JS modules passed syntax checks, all 112 words and 16 quiz configs were audited for uniqueness and accuracy, all 24 light/dark color pairs passed WCAG AA contrast, Local Storage recovery and score math passed, and real screenshots were captured via headless Chrome.
- **Git & Deployment:** Local Git is initialized on `main` with 15 files committed (`4f05a68`) and remote pointing to `github.com/Nilam911/WordWise.git`. The project is static-host ready for GitHub Pages; the initial push requires authenticating as `Nilam911` on your machine.
- **Future Scope (Not Yet Implemented):** User accounts and cloud sync, flashcards with spaced repetition, JSON backup export/import, synonyms/antonyms/roots, category-specific quizzes, daily streaks, and PWA installability.

## Slide 14 — Conclusion & Thank You
- To wrap up: WordWise demonstrates how clean HTML5, CSS3, and Vanilla JavaScript can deliver a complete, polished educational web application without heavy frameworks or backend infrastructure.
- Share the GitHub repository link (`https://github.com/Nilam911/WordWise`) and the live GitHub Pages URL (`https://nilam911.github.io/WordWise/`) *(note: make sure you have completed pushing to GitHub and enabling GitHub Pages before clicking the live link during evaluation)*.
- Thank the faculty and audience, and open the floor for questions or a live browser demo.
