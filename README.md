# WordWise — English Vocabulary Learning Platform

**Institution / College:** Neelam Goswami  
**Project Type:** Academic Web Application (Frontend-Only, Client-Side)  
**Core Stack:** HTML5 · CSS3 · Vanilla JavaScript (ES6+) · Browser Local Storage

---

## 1. Project Title

**WordWise – English Vocabulary Learning Platform**

## 2. Project Introduction

WordWise is a modern, browser-based English vocabulary learning application built entirely with standard web technologies: HTML5, CSS3, and Vanilla JavaScript (ES6+). Designed with a clean, educational SaaS-style interface, it helps learners discover new words, understand their usage through clear definitions and example sentences, save favorite words, test themselves using randomized interactive quizzes, and monitor real learning progress over time.

Because WordWise runs 100% client-side with Browser Local Storage, it requires no backend server, no database setup, no user account registration, and no paid external APIs.

## 3. Project Objectives

- Provide a structured, distraction-free environment for learning English vocabulary.
- Offer a curated dataset of over 100 practical English words across academic, professional, daily, and communication topics.
- Reinforce daily learning habits through a deterministic **Word of the Day** spotlight.
- Enable instant searching, multi-criteria filtering, sorting, bookmarking, and mastery tracking.
- Assess learner comprehension accurately using a randomized multiple-choice quiz engine with immediate feedback.
- Persist all user progress, bookmarks, quiz history, and theme preferences safely in the browser.

## 4. Purpose of the Application

Many learners struggle to retain new vocabulary when they rely only on passive word lists. WordWise solves this problem by combining four complementary learning techniques inside one cohesive dashboard:

1. **Structured discovery** (phonetic spelling, part of speech, definition, simple explanation, and contextual example).
2. **Spaced habit building** (a daily featured word that stays consistent throughout the day and changes automatically the next day).
3. **Active recall** (interactive multiple-choice quizzes across three question formats).
4. **Visible feedback** (real-time statistics, category mastery bars, and quiz score trend charts computed directly from stored progress).

## 5. Target Audience

- College and university students strengthening academic writing and examination vocabulary.
- English language learners building daily communication confidence.
- Job seekers and young professionals improving workplace and presentation vocabulary.
- Anyone looking for a lightweight, offline-ready vocabulary study companion.

## 6. Technologies Used

| Technology | Role in WordWise |
| --- | --- |
| **HTML5** | Semantic page structure, accessible navigation, modals, forms, and live regions |
| **CSS3** | Design system tokens (CSS custom properties), light/dark themes, Flexbox/Grid responsive layouts, smooth transitions |
| **Vanilla JavaScript (ES6+)** | Application routing, vocabulary search/filtering, quiz generation engine, score calculation, SVG chart rendering, and DOM updates |
| **Browser Local Storage** | Client-side persistence for learned words, bookmarks, quiz history, theme preference, and UI settings |
| **Web Speech API *(optional)*** | Built-in browser pronunciation playback when clicking **Listen** / **Pronounce** (graceful fallback if unavailable) |
| **Inline SVG Icons & Logo** | Crisp, resolution-independent icons and brand mark with zero external icon library dependency |

## 7. Hardware Requirements

- Any desktop computer, laptop, tablet, or smartphone capable of running a modern web browser.
- **Minimum RAM:** 2 GB (4 GB or more recommended).
- **Storage:** Less than 5 MB of free disk space for project files.
- **Display:** Responsive support from 320 px mobile screens to widescreen desktop monitors.

## 8. Software Requirements

- A modern web browser with JavaScript and Local Storage enabled:
  - Google Chrome (90+)
  - Mozilla Firefox (88+)
  - Microsoft Edge (90+)
  - Apple Safari (14+)
- Optional: A code editor such as Visual Studio Code to inspect or customize the source files.
- No Python, PHP, Node.js, database server, or build tool is required.

## 9. Main Application Features

- **Dynamic Dashboard:** Personalized greeting, daily motivational line, Word of the Day preview card, live KPI cards (Total Words, Words Learned, Quizzes Attempted, Average Score), overall mastery ring, difficulty progress bars, quick actions, and recent quiz activity.
- **Vocabulary Library (112 Curated Words):** Organized across 7 categories (*Daily English*, *Academic English*, *Professional English*, *Advanced Vocabulary*, *Personality and Emotions*, *Communication*, and *Commonly Confused Words*). Supports instant search (by word, meaning, explanation, or category), combined category/difficulty/status filtering, sorting (A→Z, Z→A, Difficulty), grid/list layout toggle, quick bookmarking, and learned toggles.
- **Detailed Word Modal:** Displays word, IPA phonetic pronunciation, audio playback button, part of speech, difficulty badge, category, definition, simple explanation, example sentence, copy-to-clipboard button, and learned/bookmark controls.
- **Word of the Day:** Dedicated page and dashboard card featuring one word deterministically selected by the current calendar date, plus recent daily words for quick catch-up.
- **Interactive Quiz System:** Configurable quiz length (5, 10, 15, or 20 questions) and difficulty (Easy, Medium, Hard, Mixed). Uses three question formats (*Guess the Meaning*, *Guess the Word*, and *Complete the Sentence*) with unique shuffled options, answer validation, immediate feedback, keyboard shortcuts (`1–4`, `Enter`), detailed answer review, accurate scoring, and automatic history saving.
- **Progress Tracking:** Live mastery stats, SVG score trend chart across recent quiz attempts, category mastery progress bars, and a full quiz history table with empty states when no attempts exist.
- **Bookmarks & Saved Words:** Dedicated view for managing saved vocabulary words with quick access to details, learned toggling, and bulk clear confirmation.
- **Settings:** Persistent Light/Dark theme switch and safe reset options (reset progress, clear quiz history, clear bookmarks, or reset all application data) protected by custom confirmation dialogs.

## 10. How the Application Works

1. When `index.html` loads, an inline script reads `wordwise_theme` from Local Storage before paint so there is no light/dark flicker.
2. Core scripts load in sequence under a single clean namespace (`window.WordWise`): icons, vocabulary dataset, storage manager, shared UI helpers, page modules, and the main controller (`app.js`).
3. `app.js` initializes theme state, hydrates inline SVG icons, binds delegated event listeners, and renders the active section based on the URL hash (`#dashboard`, `#vocabulary`, `#word-of-day`, `#quiz`, `#progress`, `#bookmarks`, `#settings`).
4. Every user action (marking a word as learned, bookmarking a word, completing a quiz, changing theme) updates Local Storage immediately and triggers a live refresh of the relevant counters, charts, and views.
5. Hash-based routing ensures that refreshing the browser keeps the user on the same section without losing state.

## 11. Project Folder Structure

```text
WordWise/
├── index.html          # Semantic HTML5 shell, sidebar, topbar, modals & script loader
├── css/
│   └── style.css       # Complete design system, themes, components & responsive rules
├── js/
│   ├── icons.js        # Inline Lucide-style SVG icon library (offline-ready)
│   ├── data.js         # 112 structured vocabulary entries & Word of the Day selector
│   ├── storage.js      # Safe Local Storage wrapper & live statistics calculator
│   ├── ui.js           # Reusable helpers: modal, confirm dialog, toasts, speech, cards
│   ├── dashboard.js    # Dashboard & dedicated Word of the Day view logic
│   ├── vocabulary.js   # Library search/filter/sort logic & Bookmarks view
│   ├── quiz.js         # Quiz configuration, generator, validator & results review
│   ├── progress.js     # SVG score trend chart, category bars & quiz history table
│   ├── settings.js     # Theme switcher & destructive reset controls
│   └── app.js          # Main controller, hash router, keyboard shortcuts & events
├── assets/
│   └── images/
│       └── logo.svg    # Original WordWise vector brand mark
└── README.md           # Project & academic documentation
```

## 12. Instructions to Run Locally

Because WordWise uses plain HTML, CSS, and standard browser scripts (with no CORS-restricted ES module imports), it runs directly with zero setup:

1. Open the `WordWise` project folder on your computer.
2. Double-click **`index.html`** to open it in any modern web browser.
3. *(Optional)* To run on a local static server, open the folder in VS Code and launch **Live Server**.

All progress is saved automatically in your browser's Local Storage.

## 13. Data Storage Explanation

WordWise uses **Browser Local Storage** (`window.localStorage`) to save user data persistently on the current device. No data is transmitted to any external server.

| Storage Key | Stored Content | Default |
| --- | --- | --- |
| `wordwise_learned_words` | JSON array of learned word IDs (e.g., `[1, 4, 12]`) | `[]` |
| `wordwise_bookmarked_words` | JSON array of bookmarked word IDs | `[]` |
| `wordwise_quiz_history` | JSON array of completed quiz records (`date`, `score`, `total`, `percentage`, `difficulty`) | `[]` |
| `wordwise_theme` | Plain string (`"light"` or `"dark"`) | `"light"` |
| `wordwise_preferences` | JSON object for UI state (`sidebarCollapsed`, `vocabViewMode`) | `{ sidebarCollapsed: false, vocabViewMode: "grid" }` |

Every read and write is wrapped in `try/catch` blocks inside `js/storage.js`, and stored word IDs are sanitized against the active dataset so corrupted or outdated data never breaks the application.

## 14. Future Improvements

- Add flashcards mode with flip animations and self-rating for spaced repetition.
- Add export/import of user progress as a downloadable JSON backup file.
- Include synonyms, antonyms, and word roots inside the word detail view.
- Add category-specific quiz filtering alongside difficulty selection.
- Introduce daily study streak tracking and optional configurable daily word goals.
- Add optional Progressive Web App (PWA) caching for full installability on mobile devices.

## 15. Conclusion

**WordWise** demonstrates how clean, modular HTML5, CSS3, and Vanilla JavaScript can deliver a refined, genuinely useful educational web application without heavy frameworks or backend infrastructure. Developed as an academic project for **Neelam Goswami**, it fulfills practical learning goals—daily discovery, organized vocabulary study, interactive assessment, and real progress analytics—while keeping the codebase approachable, readable, and easy to extend.

---

## Academic Project Questions & Answers

### 1. What is the purpose and target audience of the application?
The purpose of WordWise is to help learners systematically build, practice, and retain English vocabulary through definitions, phonetic pronunciation, simple explanations, contextual examples, daily words, interactive quizzes, and progress tracking. Its target audience includes college students, English language learners, and professionals preparing for academic writing, exams, interviews, or everyday communication.

### 2. Why did you choose your technologies?
HTML5, CSS3, Vanilla JavaScript (ES6+), and Browser Local Storage were chosen because they are lightweight, universally supported, free to use, require no server or database installation, and allow the entire application to run immediately in any browser. Avoiding frameworks keeps the code transparent and easy for a college student to understand, explain, and maintain, while still enabling a polished, responsive SaaS-style interface.

### 3. How are words, meanings and examples stored?
Vocabulary entries are stored inside `js/data.js` as an array of JavaScript objects (`WordWise.WORDS`). Each object follows a consistent schema containing `id`, `word`, `pronunciation`, `partOfSpeech`, `meaning`, `explanation`, `example`, `difficulty`, and `category`. Keeping the dataset in a separate file cleanly decouples content from application logic.

### 4. How does the search feature work?
In `js/vocabulary.js`, the `input` event listener on the search box updates `state.query` on every keystroke and invokes `getFilteredWords()`. That function uses `Array.prototype.filter()` to check whether the lowercased query appears inside the word, its meaning, its simple explanation, or its category. Search works simultaneously with category, difficulty, and status filters (All, Learned, Bookmarked, To Learn), followed by `Array.prototype.sort()` for alphabetical or difficulty ordering.

### 5. How are quiz questions selected?
In `js/quiz.js`, the quiz engine filters `WordWise.WORDS` according to the chosen difficulty (*Easy*, *Medium*, *Hard*, or *Mixed*). It shuffles the eligible pool using the Fisher–Yates algorithm and slices the requested number of unique words (automatically adjusting if the pool has fewer words than requested so duplicates never occur). Each question rotates through three formats (*Meaning Match*, *Word Recall*, and *Sentence Completion*) and pairs the correct entry with 3 unique distractors—preferring the same part of speech when available—before shuffling all four options.

### 6. How is the score calculated?
Each submitted answer is compared strictly against `question.correctAnswer`. If they match, `session.score` increments by `1`. At the end of the quiz, the percentage is calculated accurately using:

```text
percentage = Math.round((correctAnswers / totalQuestions) * 100)
```

For example, answering 8 out of 10 questions correctly gives a score of `8/10` and a percentage of `80%`. The completed record is saved into Local Storage, and dashboard/progress averages and highest scores are recomputed dynamically from all stored records.

### 7. Which programming concepts did you use (arrays, lists, objects, conditions or functions)?
- **Arrays & Array Methods:** Storing words, categories, quiz questions, options, learned IDs, bookmarks, and history; manipulating them with `filter()`, `map()`, `sort()`, `indexOf()`, `slice()`, and `concat()`.
- **Objects:** Structuring each vocabulary record, quiz question, session state, route map, icon dictionary, and user preferences.
- **Functions & Modular Scope:** Reusable pure functions and IIFE modules under the single `window.WordWise` namespace to avoid polluting the global scope.
- **Conditional Statements:** Multi-criteria filtering, quiz validation, format selection, difficulty styling, feedback logic, and safe empty-state rendering.
- **Loops:** `for` loops for shuffling (Fisher–Yates), building options, rendering bars/tables, and sanitizing stored IDs.
- **DOM Manipulation & Event Listeners:** Dynamic rendering, delegated click/keyboard handlers, accessible modal management, and toast notifications.
- **Date Handling & Randomization:** Deterministic `Date`-based Word of the Day selection, timestamp formatting, and Fisher–Yates randomization for quizzes.
- **Web APIs:** Local Storage persistence, Clipboard copy API, and optional Web Speech API pronunciation.

### 8. How could you add more words or topics?
Because vocabulary data is completely separated from application logic in `js/data.js`, adding more words is straightforward:
1. Open `js/data.js`.
2. Append a new object to the `WW.WORDS` array with a unique `id` and all required properties (`word`, `pronunciation`, `partOfSpeech`, `meaning`, `explanation`, `example`, `difficulty`, `category`).
3. To add a brand-new topic, append its name to the `WW.CATEGORIES` array as well.

All UI elements—the vocabulary count badges, category filter dropdown, quiz word pools, Word of the Day rotation, and category mastery progress bars—update automatically without changing any other file.
