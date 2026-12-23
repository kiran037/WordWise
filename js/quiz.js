/* ==========================================================================
   WordWise — Interactive Vocabulary Quiz Engine
   Three question formats:
     1. Guess the meaning of a word
     2. Guess the word from its meaning
     3. Complete the sentence using the correct word
   ========================================================================== */

(function (WW) {
  "use strict";

  var CONFIG = {
    questionCount: 10,
    difficulty: "Mixed"
  };

  var session = null; // Holds active or completed quiz session state
  var mode = "setup"; // setup | active | results

  // Fisher-Yates shuffle returning a new array
  function shuffle(array) {
    var arr = array.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = arr[i];
      arr[i] = arr[j];
      arr[j] = temp;
    }
    return arr;
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function getPoolByDifficulty(difficulty) {
    if (difficulty === "Mixed") return WW.WORDS.slice();
    return WW.WORDS.filter(function (w) {
      return w.difficulty === difficulty;
    });
  }

  // Safely create 3 unique distractor words (prefer same part of speech/category when possible)
  function pickDistractors(target, fullPool) {
    var seenWords = {};
    seenWords[target.word.toLowerCase()] = true;
    var seenMeanings = {};
    seenMeanings[target.meaning.toLowerCase()] = true;

    var samePos = shuffle(fullPool.filter(function (w) {
      return w.id !== target.id && w.partOfSpeech === target.partOfSpeech;
    }));
    var others = shuffle(fullPool.filter(function (w) {
      return w.id !== target.id && w.partOfSpeech !== target.partOfSpeech;
    }));

    var candidates = samePos.concat(others);
    var chosen = [];
    for (var i = 0; i < candidates.length && chosen.length < 3; i++) {
      var cand = candidates[i];
      var wKey = cand.word.toLowerCase();
      var mKey = cand.meaning.toLowerCase();
      if (!seenWords[wKey] && !seenMeanings[mKey]) {
        seenWords[wKey] = true;
        seenMeanings[mKey] = true;
        chosen.push(cand);
      }
    }
    return chosen;
  }

  function buildSentenceBlank(wordObj) {
    var regex = new RegExp("\\b" + escapeRegExp(wordObj.word) + "\\b", "i");
    if (!regex.test(wordObj.example)) {
      return null;
    }
    return wordObj.example.replace(regex, "________");
  }

  function buildQuestion(wordObj, formatIndex, distractorPool) {
    var distractors = pickDistractors(wordObj, distractorPool);
    var formats = ["meaning", "word", "sentence"];
    var format = formats[formatIndex % formats.length];

    var blankedSentence = format === "sentence" ? buildSentenceBlank(wordObj) : null;
    if (format === "sentence" && !blankedSentence) {
      format = "word";
    }

    var options;
    var correctValue;
    var promptHtml;
    var plainPrompt;
    var typeLabel;

    if (format === "meaning") {
      typeLabel = "Meaning Match";
      promptHtml =
        'What is the meaning of <span class="quiz-prompt-highlight">&ldquo;' +
        WW.ui.escapeHtml(wordObj.word) + "&rdquo;</span>?";
      plainPrompt = 'What is the meaning of "' + wordObj.word + '"?';
      correctValue = wordObj.meaning;
      options = shuffle([wordObj].concat(distractors)).map(function (item) {
        return item.meaning;
      });
    } else if (format === "word") {
      typeLabel = "Word Recall";
      promptHtml =
        'Which word matches this definition?<br/><span style="font-weight:500;font-size:1.05rem;color:var(--text-secondary);display:block;margin-top:8px;">&ldquo;' +
        WW.ui.escapeHtml(wordObj.meaning) + "&rdquo;</span>";
      plainPrompt = 'Which word matches: "' + wordObj.meaning + '"?';
      correctValue = wordObj.word;
      options = shuffle([wordObj].concat(distractors)).map(function (item) {
        return item.word;
      });
    } else {
      typeLabel = "Sentence Completion";
      promptHtml =
        'Complete the sentence with the correct word:<br/><span style="font-weight:500;font-size:1.08rem;color:var(--text-secondary);display:block;margin-top:8px;font-style:italic;">&ldquo;' +
        WW.ui.escapeHtml(blankedSentence) + "&rdquo;</span>";
      plainPrompt = 'Complete the sentence: "' + blankedSentence + '"';
      correctValue = wordObj.word;
      options = shuffle([wordObj].concat(distractors)).map(function (item) {
        return item.word;
      });
    }

    // Double-check uniqueness guard
    var uniqueOptions = [];
    for (var i = 0; i < options.length; i++) {
      if (uniqueOptions.indexOf(options[i]) === -1) {
        uniqueOptions.push(options[i]);
      }
    }

    return {
      wordId: wordObj.id,
      word: wordObj.word,
      partOfSpeech: wordObj.partOfSpeech,
      difficulty: wordObj.difficulty,
      category: wordObj.category,
      meaning: wordObj.meaning,
      explanation: wordObj.explanation,
      example: wordObj.example,
      format: format,
      typeLabel: typeLabel,
      promptHtml: promptHtml,
      plainPrompt: plainPrompt,
      options: uniqueOptions,
      correctAnswer: correctValue,
      selectedAnswer: null,
      submitted: false,
      isCorrect: false
    };
  }

  function startQuiz() {
    var pool = getPoolByDifficulty(CONFIG.difficulty);
    if (pool.length < 4) {
      WW.ui.toast("Not enough words available for this quiz configuration.", "error");
      return;
    }

    var actualCount = Math.min(CONFIG.questionCount, pool.length);
    var selectedWords = shuffle(pool).slice(0, actualCount);
    var distractorSource = pool.length >= 10 ? pool : WW.WORDS;

    var questions = [];
    for (var i = 0; i < selectedWords.length; i++) {
      questions.push(buildQuestion(selectedWords[i], i, distractorSource));
    }

    session = {
      difficulty: CONFIG.difficulty,
      requestedCount: CONFIG.questionCount,
      questions: questions,
      currentIndex: 0,
      score: 0,
      startedAt: new Date().toISOString(),
      completedAt: null,
      saved: false,
      errorMsg: ""
    };

    mode = "active";
    render();
  }

  function renderSetup(container) {
    var pool = getPoolByDifficulty(CONFIG.difficulty);
    var insufficient = pool.length < CONFIG.questionCount;
    var effectiveCount = Math.min(CONFIG.questionCount, pool.length);

    var counts = [5, 10, 15, 20];
    var countBtns = "";
    for (var i = 0; i < counts.length; i++) {
      var c = counts[i];
      var selected = CONFIG.questionCount === c;
      countBtns +=
        '<button type="button" class="choice-pill' + (selected ? " is-selected" : "") + '" ' +
        'data-quiz-count="' + c + '" aria-pressed="' + (selected ? "true" : "false") + '">' +
        c + " Words" +
        '<span class="choice-pill-sub">' + (c <= 5 ? "Quick" : c <= 10 ? "Standard" : c <= 15 ? "Extended" : "Deep") + "</span>" +
        "</button>";
    }

    var diffs = [
      { key: "Easy", sub: "Core words" },
      { key: "Medium", sub: "Everyday mastery" },
      { key: "Hard", sub: "Advanced" },
      { key: "Mixed", sub: "All levels" }
    ];
    var diffBtns = "";
    for (var d = 0; d < diffs.length; d++) {
      var item = diffs[d];
      var countInDiff = getPoolByDifficulty(item.key).length;
      var active = CONFIG.difficulty === item.key;
      diffBtns +=
        '<button type="button" class="choice-pill' + (active ? " is-selected" : "") + '" ' +
        'data-quiz-diff="' + item.key + '" aria-pressed="' + (active ? "true" : "false") + '">' +
        item.key +
        '<span class="choice-pill-sub">' + countInDiff + " words</span>" +
        "</button>";
    }

    var stats = WW.storage.getStats();

    container.innerHTML =
      '<div class="page-header">' +
        "<div>" +
          '<h2 class="page-title">Interactive Quiz</h2>' +
          '<p class="page-subtitle">Challenge your recall with randomized multiple-choice questions across three interactive formats.</p>' +
        "</div>" +
      "</div>" +

      '<div class="quiz-setup-grid">' +
        '<div class="card card-pad">' +
          '<div class="quiz-option-group">' +
            '<div class="quiz-group-label">' +
              "<span>Number of Questions</span>" +
              '<span class="badge badge-primary">' + effectiveCount + " selected</span>" +
            "</div>" +
            '<div class="choice-pills">' + countBtns + "</div>" +
          "</div>" +

          '<div class="quiz-option-group">' +
            '<div class="quiz-group-label">' +
              "<span>Difficulty Level</span>" +
              '<span class="badge badge-neutral">' + pool.length + " available</span>" +
            "</div>" +
            '<div class="choice-pills">' + diffBtns + "</div>" +
          "</div>" +

          (insufficient
            ? '<div class="quiz-notice">' + WW.icon("alert-triangle") +
                "<span>The <strong>" + CONFIG.difficulty + "</strong> category currently has " + pool.length +
                " words. This quiz will include <strong>" + effectiveCount + "</strong> unique questions without duplicates.</span>" +
              "</div>"
            : "") +

          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding-top:8px;">' +
            '<span style="font-size:0.825rem;color:var(--text-muted);">No duplicate questions &middot; Saved to Progress</span>' +
            '<button type="button" class="btn btn-primary btn-lg" id="start-quiz-btn">' +
              WW.icon("play") + "Start Quiz" +
            "</button>" +
          "</div>" +
        "</div>" +

        '<div class="wotd-side-stack">' +
          '<div class="card card-pad">' +
            '<div class="card-header">' +
              "<div>" +
                '<h3 class="card-title">Question Formats</h3>' +
                '<p class="card-subtitle">Mixed automatically in every quiz</p>' +
              "</div>" +
            "</div>" +
            '<div class="quiz-format-list">' +
              '<div class="quiz-format-item">' +
                '<span class="quiz-format-icon">' + WW.icon("book-open") + "</span>" +
                "<div>" +
                  '<div class="quiz-format-title">Guess the Meaning</div>' +
                  '<div class="quiz-format-desc">Identify the right definition for a featured word.</div>' +
                "</div>" +
              "</div>" +
              '<div class="quiz-format-item">' +
                '<span class="quiz-format-icon">' + WW.icon("help-circle") + "</span>" +
                "<div>" +
                  '<div class="quiz-format-title">Guess the Word</div>' +
                  '<div class="quiz-format-desc">Match a clear definition back to its vocabulary term.</div>' +
                "</div>" +
              "</div>" +
              '<div class="quiz-format-item">' +
                '<span class="quiz-format-icon">' + WW.icon("file-text") + "</span>" +
                "<div>" +
                  '<div class="quiz-format-title">Complete the Sentence</div>' +
                  '<div class="quiz-format-desc">Choose the best word to fill in a natural context blank.</div>' +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +

          '<div class="card card-pad">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">' +
              "<div>" +
                '<div style="font-size:0.78rem;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em;">Your Quiz Record</div>' +
                '<div style="font-size:1.25rem;font-weight:800;margin-top:4px;" class="tabular">' +
                  (stats.quizzesCount > 0 ? stats.avgScore + "% Avg" : "Ready for #1") +
                "</div>" +
                '<div style="font-size:0.8rem;color:var(--text-muted);">' +
                  (stats.quizzesCount > 0
                    ? stats.quizzesCount + " completed &middot; Best: " + stats.highestScore + "%"
                    : "Complete a quiz to track your score history") +
                "</div>" +
              "</div>" +
              '<span class="stat-icon is-violet">' + WW.icon("trophy") + "</span>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var countButtons = container.querySelectorAll("[data-quiz-count]");
    for (var cb = 0; cb < countButtons.length; cb++) {
      countButtons[cb].addEventListener("click", function () {
        CONFIG.questionCount = Number(this.getAttribute("data-quiz-count"));
        renderSetup(container);
      });
    }

    var diffButtons = container.querySelectorAll("[data-quiz-diff]");
    for (var db = 0; db < diffButtons.length; db++) {
      diffButtons[db].addEventListener("click", function () {
        CONFIG.difficulty = this.getAttribute("data-quiz-diff");
        renderSetup(container);
      });
    }

    document.getElementById("start-quiz-btn").addEventListener("click", startQuiz);
  }

  function updateOptionSelection(container, q) {
    var btns = container.querySelectorAll("[data-quiz-option]");
    for (var i = 0; i < btns.length; i++) {
      var idx = Number(btns[i].getAttribute("data-quiz-option"));
      var isSelected = q.options[idx] === q.selectedAnswer;
      btns[i].classList.toggle("is-selected", isSelected);
      btns[i].setAttribute("aria-pressed", isSelected ? "true" : "false");
    }
    var errEl = document.getElementById("quiz-error-msg");
    if (errEl) errEl.textContent = session ? session.errorMsg : "";
  }

  function renderActiveQuiz(container) {
    var q = session.questions[session.currentIndex];
    var total = session.questions.length;
    var qNum = session.currentIndex + 1;
    var progressPct = Math.round(((q.submitted ? qNum : qNum - 1) / total) * 100);
    var letters = ["A", "B", "C", "D"];
    var esc = WW.ui.escapeHtml;

    var optionsHtml = "";
    for (var i = 0; i < q.options.length; i++) {
      var opt = q.options[i];
      var cls = "quiz-option";
      var iconHtml = "";
      if (!q.submitted && q.selectedAnswer === opt) {
        cls += " is-selected";
      } else if (q.submitted) {
        if (opt === q.correctAnswer) {
          cls += " is-correct";
          iconHtml = '<span class="quiz-option-icon">' + WW.icon("check-circle") + "</span>";
        } else if (opt === q.selectedAnswer && opt !== q.correctAnswer) {
          cls += " is-incorrect";
          iconHtml = '<span class="quiz-option-icon">' + WW.icon("x-circle") + "</span>";
        }
      }

      optionsHtml +=
        '<button type="button" class="' + cls + '" data-quiz-option="' + i + '" ' +
        (q.submitted ? "disabled" : "") + ' aria-pressed="' + (q.selectedAnswer === opt ? "true" : "false") + '">' +
          '<span class="quiz-option-letter">' + letters[i] + "</span>" +
          '<span class="quiz-option-text">' + esc(opt) + "</span>" +
          iconHtml +
        "</button>";
    }

    var feedbackHtml = "";
    if (q.submitted) {
      feedbackHtml =
        '<div class="quiz-feedback ' + (q.isCorrect ? "is-correct" : "is-incorrect") + '" role="status">' +
          '<div class="quiz-feedback-title">' +
            WW.icon(q.isCorrect ? "check-circle" : "x-circle") +
            (q.isCorrect ? "Correct answer!" : "Incorrect") +
          "</div>" +
          '<div class="quiz-feedback-body">' +
            (q.isCorrect
              ? 'Great work! <strong>' + esc(q.word) + "</strong>: " + esc(q.explanation)
              : 'Correct answer: <strong>' + esc(q.correctAnswer) + '</strong>. ' + esc(q.explanation)) +
          "</div>" +
        "</div>";
    }

    var isLast = qNum === total;

    container.innerHTML =
      '<div class="quiz-stage">' +
        '<div class="quiz-topbar">' +
          '<span class="quiz-counter">Question ' + qNum + " of " + total + "</span>" +
          '<div style="display:flex;align-items:center;gap:10px;">' +
            '<span class="badge badge-primary tabular">Score: ' + session.score + "/" + (q.submitted ? qNum : qNum - 1) + "</span>" +
            '<button type="button" class="btn btn-ghost btn-sm" id="quit-quiz-btn">Exit Quiz</button>' +
          "</div>" +
        "</div>" +
        '<div class="quiz-progress-wrap">' +
          '<div class="progress-track progress-track-lg">' +
            '<div class="progress-fill" style="width:' + progressPct + '%"></div>' +
          "</div>" +
        "</div>" +

        '<div class="card quiz-question-card">' +
          '<div class="quiz-question-meta">' +
            '<span class="badge badge-primary">' + esc(q.typeLabel) + "</span>" +
            '<span class="badge ' + WW.ui.getDifficultyBadgeClass(q.difficulty) + '">' + esc(q.difficulty) + "</span>" +
            '<span class="badge badge-neutral">' + esc(q.category) + "</span>" +
          "</div>" +

          '<div class="quiz-prompt">' + q.promptHtml + "</div>" +
          '<div class="quiz-options" role="group" aria-label="Answer options">' + optionsHtml + "</div>" +

          feedbackHtml +

          '<div class="quiz-actions">' +
            '<span class="quiz-error-msg" id="quiz-error-msg">' + esc(session.errorMsg) + "</span>" +
            (q.submitted
              ? '<button type="button" class="btn btn-primary" id="quiz-next-btn">' +
                  (isLast ? "View Results" : "Next Question") + WW.icon("arrow-right") +
                "</button>"
              : '<button type="button" class="btn btn-primary" id="quiz-submit-btn">' +
                  "Submit Answer" + WW.icon("check") +
                "</button>") +
          "</div>" +
        "</div>" +
      "</div>";

    var optBtns = container.querySelectorAll("[data-quiz-option]");
    for (var o = 0; o < optBtns.length; o++) {
      optBtns[o].addEventListener("click", function () {
        if (q.submitted) return;
        var idx = Number(this.getAttribute("data-quiz-option"));
        q.selectedAnswer = q.options[idx];
        session.errorMsg = "";
        updateOptionSelection(container, q);
      });
    }

    var submitBtn = document.getElementById("quiz-submit-btn");
    if (submitBtn) {
      submitBtn.addEventListener("click", submitCurrentAnswer);
    }

    var nextBtn = document.getElementById("quiz-next-btn");
    if (nextBtn) {
      nextBtn.addEventListener("click", advanceQuiz);
      nextBtn.focus();
    }

    document.getElementById("quit-quiz-btn").addEventListener("click", function () {
      WW.ui.openConfirm({
        title: "Exit current quiz?",
        message: "Your progress in this unfinished quiz will not be saved to your quiz history.",
        confirmLabel: "Exit Quiz",
        onConfirm: function () {
          session = null;
          mode = "setup";
          render();
        }
      });
    });
  }

  function submitCurrentAnswer() {
    if (!session || mode !== "active") return;
    var q = session.questions[session.currentIndex];
    if (q.submitted) return;

    if (!q.selectedAnswer) {
      session.errorMsg = "Please select an answer before submitting.";
      var errEl = document.getElementById("quiz-error-msg");
      if (errEl) errEl.textContent = session.errorMsg;
      return;
    }

    q.submitted = true;
    q.isCorrect = q.selectedAnswer === q.correctAnswer;
    session.errorMsg = "";
    if (q.isCorrect) {
      session.score += 1;
    }

    renderActiveQuiz(document.getElementById("view-quiz"));
  }

  function advanceQuiz() {
    if (!session || mode !== "active") return;
    if (session.currentIndex < session.questions.length - 1) {
      session.currentIndex += 1;
      session.errorMsg = "";
      renderActiveQuiz(document.getElementById("view-quiz"));
    } else {
      finishQuiz();
    }
  }

  function finishQuiz() {
    session.completedAt = new Date().toISOString();
    var total = session.questions.length;
    var percentage = Math.round((session.score / total) * 100);

    if (!session.saved) {
      WW.storage.addQuizResult({
        id: Date.now(),
        date: session.completedAt,
        score: session.score,
        total: total,
        percentage: percentage,
        difficulty: session.difficulty
      });
      session.saved = true;
      if (WW.refreshAllViews) WW.refreshAllViews(true);
    }

    mode = "results";
    render();
  }

  function renderResults(container) {
    var total = session.questions.length;
    var correct = session.score;
    var incorrect = total - correct;
    var pct = Math.round((correct / total) * 100);
    var esc = WW.ui.escapeHtml;

    var ringRadius = 52;
    var circ = 2 * Math.PI * ringRadius;
    var offset = circ * (1 - pct / 100);
    var ringColor = pct >= 80 ? "var(--success-bar)" : pct >= 50 ? "var(--warning-bar)" : "var(--danger-bar)";

    var headline =
      pct === 100 ? "Perfect Score!"
      : pct >= 80 ? "Excellent Performance!"
      : pct >= 60 ? "Solid Progress!"
      : "Good Practice — Keep Going!";

    var subtitle =
      pct >= 80
        ? "Strong recall! You clearly know these vocabulary words well."
        : "Review the explanations below to lock the tricky words into memory.";

    var reviewHtml = "";
    for (var i = 0; i < session.questions.length; i++) {
      var q = session.questions[i];
      reviewHtml +=
        '<div class="review-item ' + (q.isCorrect ? "is-correct" : "is-incorrect") + '">' +
          '<div class="review-item-header">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<span class="badge ' + (q.isCorrect ? "badge-easy" : "badge-hard") + '">' +
                WW.icon(q.isCorrect ? "check" : "x") + (q.isCorrect ? "Correct" : "Incorrect") +
              "</span>" +
              '<span class="badge badge-neutral">Q' + (i + 1) + " &middot; " + esc(q.typeLabel) + "</span>" +
            "</div>" +
            '<button type="button" class="btn btn-ghost btn-sm" data-open-word="' + q.wordId + '">View Word' + WW.icon("arrow-right") + "</button>" +
          "</div>" +
          '<div class="review-q-text">' + esc(q.plainPrompt) + "</div>" +
          '<div class="review-answers">' +
            '<div><strong>Your answer:</strong> <span style="color:' + (q.isCorrect ? "var(--success)" : "var(--danger)") + ';">' + esc(q.selectedAnswer) + "</span></div>" +
            (!q.isCorrect
              ? '<div><strong>Correct answer:</strong> <span style="color:var(--success);font-weight:600;">' + esc(q.correctAnswer) + "</span></div>"
              : "") +
          "</div>" +
          '<div class="review-explanation"><strong>' + esc(q.word) + ":</strong> " + esc(q.explanation) + "</div>" +
        "</div>";
    }

    container.innerHTML =
      '<div class="quiz-stage">' +
        '<div class="card results-hero">' +
          '<div class="results-badge-ring">' +
            '<svg viewBox="0 0 124 124" aria-label="Quiz score ' + pct + ' percent">' +
              '<circle cx="62" cy="62" r="' + ringRadius + '" fill="none" stroke="var(--bg-subtle)" stroke-width="11"></circle>' +
              '<circle cx="62" cy="62" r="' + ringRadius + '" fill="none" stroke="' + ringColor + '" stroke-width="11" ' +
                'stroke-linecap="round" stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '"></circle>' +
            "</svg>" +
            '<div class="results-score-center">' +
              '<span class="results-pct">' + pct + "%</span>" +
              '<span class="results-ratio">' + correct + "/" + total + "</span>" +
            "</div>" +
          "</div>" +
          '<h2 class="results-title">' + headline + "</h2>" +
          '<p class="results-subtitle">' + subtitle + "</p>" +
          '<div class="results-metrics">' +
            '<span class="results-metric-pill">Score: ' + correct + "/" + total + "</span>" +
            '<span class="results-metric-pill is-correct">Correct: ' + correct + "</span>" +
            '<span class="results-metric-pill is-incorrect">Incorrect: ' + incorrect + "</span>" +
            '<span class="results-metric-pill">' + esc(session.difficulty) + "</span>" +
          "</div>" +
          '<div class="results-actions">' +
            '<button type="button" class="btn btn-primary" id="restart-quiz-btn">' +
              WW.icon("rotate-ccw") + "Restart Quiz" +
            "</button>" +
            '<button type="button" class="btn btn-secondary" id="new-config-quiz-btn">' +
              WW.icon("settings") + "Change Settings" +
            "</button>" +
            '<button type="button" class="btn btn-soft" data-nav="dashboard">' +
              WW.icon("arrow-left") + "Back to Dashboard" +
            "</button>" +
          "</div>" +
        "</div>" +

        '<div class="card card-pad">' +
          '<div class="card-header">' +
            "<div>" +
              '<h3 class="card-title">Answer Review</h3>' +
              '<p class="card-subtitle">Detailed explanations saved in your learning history</p>' +
            "</div>" +
          "</div>" +
          '<div class="review-list">' + reviewHtml + "</div>" +
        "</div>" +
      "</div>";

    document.getElementById("restart-quiz-btn").addEventListener("click", startQuiz);
    document.getElementById("new-config-quiz-btn").addEventListener("click", function () {
      session = null;
      mode = "setup";
      render();
    });
  }

  function render() {
    var container = document.getElementById("view-quiz");
    if (!container) return;
    if (mode === "active" && session) {
      renderActiveQuiz(container);
    } else if (mode === "results" && session) {
      renderResults(container);
    } else {
      renderSetup(container);
    }
  }

  // Keyboard shortcuts while actively taking a quiz (1-4 to pick, Enter to submit/advance)
  document.addEventListener("keydown", function (e) {
    if (mode !== "active" || !session) return;
    var view = document.getElementById("view-quiz");
    if (!view || view.hidden) return;
    if (!document.getElementById("word-modal").hidden || !document.getElementById("confirm-modal").hidden) return;
    var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;

    var q = session.questions[session.currentIndex];
    if (!q.submitted && ["1", "2", "3", "4"].indexOf(e.key) !== -1) {
      var idx = Number(e.key) - 1;
      if (q.options[idx] !== undefined) {
        q.selectedAnswer = q.options[idx];
        session.errorMsg = "";
        updateOptionSelection(view, q);
        var chosenBtn = view.querySelector('[data-quiz-option="' + idx + '"]');
        if (chosenBtn) chosenBtn.focus();
      }
    } else if (e.key === "Enter") {
      var isOptionFocused = e.target && e.target.matches && e.target.matches("[data-quiz-option]");
      if (isOptionFocused && !q.submitted) {
        var focusedIdx = Number(e.target.getAttribute("data-quiz-option"));
        if (q.selectedAnswer && q.options[focusedIdx] === q.selectedAnswer) {
          e.preventDefault();
          submitCurrentAnswer();
        }
        return;
      }
      if (tag !== "button") {
        e.preventDefault();
        if (q.submitted) advanceQuiz();
        else submitCurrentAnswer();
      }
    }
  });

  WW.quiz = {
    render: render
  };
})((window.WordWise = window.WordWise || {}));
