/* ==========================================================================
   WordWise — Dashboard & Word of the Day Views
   All statistics are computed dynamically from real Local Storage data.
   ========================================================================== */

(function (WW) {
  "use strict";

  var MOTIVATIONAL_LINES = [
    "Small daily practice builds remarkable fluency over time.",
    "Every new word sharpens how clearly you think and express ideas.",
    "Consistency beats intensity—master just a few words today.",
    "Strong vocabulary turns good writing into persuasive storytelling."
  ];

  function getDailyMotivation() {
    var d = new Date();
    return MOTIVATIONAL_LINES[(d.getDate() + d.getMonth()) % MOTIVATIONAL_LINES.length];
  }

  function countByDifficulty(ids) {
    var counts = { Easy: 0, Medium: 0, Hard: 0 };
    var totals = { Easy: 0, Medium: 0, Hard: 0 };
    var learnedSet = {};
    for (var i = 0; i < ids.length; i++) learnedSet[ids[i]] = true;

    for (var j = 0; j < WW.WORDS.length; j++) {
      var w = WW.WORDS[j];
      totals[w.difficulty] = (totals[w.difficulty] || 0) + 1;
      if (learnedSet[w.id]) {
        counts[w.difficulty] = (counts[w.difficulty] || 0) + 1;
      }
    }
    return { counts: counts, totals: totals };
  }

  function renderDashboard() {
    var container = document.getElementById("view-dashboard");
    if (!container) return;

    var stats = WW.storage.getStats();
    var wotd = WW.getWordOfTheDay();
    var wotdLearned = WW.storage.isLearned(wotd.id);
    var wotdBookmarked = WW.storage.isBookmarked(wotd.id);
    var diffStats = countByDifficulty(stats.learnedIds);
    var esc = WW.ui.escapeHtml;

    var ringRadius = 44;
    var ringCircumference = 2 * Math.PI * ringRadius;
    var ringOffset = ringCircumference * (1 - stats.masteryPct / 100);

    var recentHtml = "";
    if (stats.history.length === 0) {
      recentHtml =
        '<div class="empty-state" style="padding:32px 20px;">' +
          '<div class="empty-icon">' + WW.icon("brain") + "</div>" +
          '<h3 class="empty-title">No quizzes taken yet</h3>' +
          '<p class="empty-desc">Take your first quick quiz to measure your vocabulary retention and track progress here.</p>' +
          '<button type="button" class="btn btn-primary btn-sm" data-nav="quiz">' + WW.icon("play") + "Start a Quiz</button>" +
        "</div>";
    } else {
      var recent = stats.history.slice(0, 5);
      recentHtml = '<div class="activity-list">';
      for (var i = 0; i < recent.length; i++) {
        var r = recent[i];
        var pct = Math.round((r.score / r.total) * 100);
        var cls = pct >= 80 ? "is-high" : pct >= 50 ? "is-mid" : "is-low";
        recentHtml +=
          '<div class="activity-item">' +
            '<div class="activity-left">' +
              '<span class="activity-score-pill ' + cls + '">' + pct + "%</span>" +
              '<div class="activity-info">' +
                '<div class="activity-title">' + esc(r.difficulty) + " Quiz &middot; " + r.total + " questions</div>" +
                '<div class="activity-meta">' + esc(WW.ui.formatDateTime(r.date)) + "</div>" +
              "</div>" +
            "</div>" +
            '<span class="activity-right">' + r.score + "/" + r.total + "</span>" +
          "</div>";
      }
      recentHtml += "</div>";
    }

    container.innerHTML =
      '<div class="dash-hero">' +
        '<div class="card welcome-card">' +
          "<div>" +
            '<span class="welcome-eyebrow">' + WW.icon("sparkles") + esc(WW.ui.formatDate(new Date())) + "</span>" +
            '<h2 class="welcome-title">' + esc(WW.ui.getGreeting()) + ", Learner</h2>" +
            '<p class="welcome-subtitle">' + esc(getDailyMotivation()) + "</p>" +
          "</div>" +
          '<div class="welcome-actions">' +
            '<button type="button" class="btn btn-primary" data-nav="vocabulary">' +
              WW.icon("book-open") + "Explore Vocabulary" +
            "</button>" +
            '<button type="button" class="btn btn-secondary" data-nav="quiz">' +
              WW.icon("brain") + "Take a Quiz" +
            "</button>" +
          "</div>" +
        "</div>" +

        '<div class="card wotd-card">' +
          '<div class="wotd-top">' +
            '<span class="wotd-label">' + WW.icon("sparkles") + "Word of the Day</span>" +
            '<span class="badge ' + WW.ui.getDifficultyBadgeClass(wotd.difficulty) + '">' + esc(wotd.difficulty) + "</span>" +
          "</div>" +
          "<div>" +
            '<h3 class="wotd-word">' + esc(wotd.word) + "</h3>" +
            '<div class="wotd-meta">' +
              '<span class="wotd-pronunciation">' + esc(wotd.pronunciation) + "</span>" +
              "<span>&middot;</span>" +
              "<span>" + esc(wotd.partOfSpeech) + "</span>" +
            "</div>" +
          "</div>" +
          '<p class="wotd-meaning">' + esc(wotd.meaning) + "</p>" +
          '<p class="wotd-example">&ldquo;' + esc(wotd.example) + "&rdquo;</p>" +
          '<div class="wotd-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-open-word="' + wotd.id + '">' +
              "View Details" + WW.icon("arrow-right") +
            "</button>" +
            '<button type="button" class="btn ' + (wotdLearned ? "btn-success" : "btn-secondary") + ' btn-sm" data-wotd-learn="' + wotd.id + '">' +
              WW.icon(wotdLearned ? "check-circle" : "check") + (wotdLearned ? "Learned" : "Mark Learned") +
            "</button>" +
            '<button type="button" class="icon-btn icon-btn-bordered' + (wotdBookmarked ? " is-bookmarked" : "") + '" ' +
              'data-toggle-bookmark="' + wotd.id + '" title="' + (wotdBookmarked ? "Remove bookmark" : "Bookmark word") + '" ' +
              'aria-label="' + (wotdBookmarked ? "Remove bookmark" : "Bookmark word") + '">' +
              WW.icon(wotdBookmarked ? "bookmark-filled" : "bookmark") +
            "</button>" +
          "</div>" +
        "</div>" +
      "</div>" +

      '<div class="stats-grid">' +
        '<div class="card stat-card">' +
          '<div class="stat-top">' +
            '<span class="stat-label">Total Words</span>' +
            '<span class="stat-icon is-indigo">' + WW.icon("layers") + "</span>" +
          "</div>" +
          "<div>" +
            '<div class="stat-value">' + stats.totalWords + "</div>" +
            '<div class="stat-meta">Across ' + WW.CATEGORIES.length + " curated categories</div>" +
          "</div>" +
        "</div>" +

        '<div class="card stat-card">' +
          '<div class="stat-top">' +
            '<span class="stat-label">Words Learned</span>' +
            '<span class="stat-icon is-green">' + WW.icon("check-circle") + "</span>" +
          "</div>" +
          "<div>" +
            '<div class="stat-value">' + stats.learnedCount + "</div>" +
            '<div class="stat-meta">' + stats.remainingCount + " remaining to master</div>" +
          "</div>" +
        "</div>" +

        '<div class="card stat-card">' +
          '<div class="stat-top">' +
            '<span class="stat-label">Quizzes Attempted</span>' +
            '<span class="stat-icon is-violet">' + WW.icon("target") + "</span>" +
          "</div>" +
          "<div>" +
            '<div class="stat-value">' + stats.quizzesCount + "</div>" +
            '<div class="stat-meta">' + (stats.quizzesCount > 0 ? "Best score: " + stats.highestScore + "%" : "No attempts yet") + "</div>" +
          "</div>" +
        "</div>" +

        '<div class="card stat-card">' +
          '<div class="stat-top">' +
            '<span class="stat-label">Average Score</span>' +
            '<span class="stat-icon is-amber">' + WW.icon("trophy") + "</span>" +
          "</div>" +
          "<div>" +
            '<div class="stat-value">' + (stats.quizzesCount > 0 ? stats.avgScore + "%" : "—") + "</div>" +
            '<div class="stat-meta">' + (stats.quizzesCount > 0 ? "Across " + stats.quizzesCount + (stats.quizzesCount === 1 ? " quiz" : " quizzes") : "Complete a quiz to unlock") + "</div>" +
          "</div>" +
        "</div>" +
      "</div>" +

      '<div class="dash-lower">' +
        '<div class="card card-pad">' +
          '<div class="card-header">' +
            "<div>" +
              '<h3 class="card-title">Learning Progress</h3>' +
              '<p class="card-subtitle">Your mastery across difficulty levels</p>' +
            "</div>" +
            '<button type="button" class="btn btn-ghost btn-sm" data-nav="progress">View All' + WW.icon("chevron-right") + "</button>" +
          "</div>" +

          '<div class="progress-overview">' +
            '<div class="ring-wrap">' +
              '<svg class="ring-svg" viewBox="0 0 108 108" aria-label="Overall progress ' + stats.masteryPct + ' percent">' +
                '<circle class="ring-bg" cx="54" cy="54" r="' + ringRadius + '"></circle>' +
                '<circle class="ring-fg" cx="54" cy="54" r="' + ringRadius + '" ' +
                  'stroke-dasharray="' + ringCircumference.toFixed(2) + '" ' +
                  'stroke-dashoffset="' + ringOffset.toFixed(2) + '"></circle>' +
              "</svg>" +
              '<div class="ring-center">' +
                '<span class="ring-pct">' + stats.masteryPct + "%</span>" +
                '<span class="ring-sub">Mastered</span>' +
              "</div>" +
            "</div>" +
            '<div class="progress-breakdown">' +
              renderDifficultyRow("Easy", diffStats.counts.Easy, diffStats.totals.Easy, "is-success") +
              renderDifficultyRow("Medium", diffStats.counts.Medium, diffStats.totals.Medium, "is-warning") +
              renderDifficultyRow("Hard", diffStats.counts.Hard, diffStats.totals.Hard, "is-danger") +
            "</div>" +
          "</div>" +

          '<div class="quick-actions-grid">' +
            '<button type="button" class="quick-action-tile" data-nav="word-of-day">' +
              WW.icon("sparkles") +
              "<span>" +
                '<span class="quick-action-title">Daily Spotlight</span>' +
                '<span class="quick-action-sub">Today: ' + esc(wotd.word) + "</span>" +
              "</span>" +
            "</button>" +
            '<button type="button" class="quick-action-tile" data-nav="bookmarks">' +
              WW.icon("bookmark") +
              "<span>" +
                '<span class="quick-action-title">Saved Words</span>' +
                '<span class="quick-action-sub">' + stats.bookmarkedCount + " bookmarked</span>" +
              "</span>" +
            "</button>" +
            '<button type="button" class="quick-action-tile" data-nav="vocabulary" data-vocab-preset="learned">' +
              WW.icon("check-circle") +
              "<span>" +
                '<span class="quick-action-title">Review Learned</span>' +
                '<span class="quick-action-sub">' + stats.learnedCount + " completed</span>" +
              "</span>" +
            "</button>" +
            '<button type="button" class="quick-action-tile" data-nav="quiz">' +
              WW.icon("zap") +
              "<span>" +
                '<span class="quick-action-title">Quick Quiz</span>' +
                '<span class="quick-action-sub">Test your recall</span>' +
              "</span>" +
            "</button>" +
          "</div>" +
        "</div>" +

        '<div class="card card-pad">' +
          '<div class="card-header">' +
            "<div>" +
              '<h3 class="card-title">Recent Quiz Activity</h3>' +
              '<p class="card-subtitle">Latest completed practice sessions</p>' +
            "</div>" +
            (stats.history.length > 0
              ? '<button type="button" class="btn btn-ghost btn-sm" data-nav="progress">History' + WW.icon("chevron-right") + "</button>"
              : "") +
          "</div>" +
          recentHtml +
        "</div>" +
      "</div>";

    bindWotdLearnButtons(container);
  }

  function renderDifficultyRow(label, count, total, barClass) {
    var pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return (
      '<div class="breakdown-row">' +
        '<div class="breakdown-label-row">' +
          "<span>" + label + "</span>" +
          "<span>" + count + "/" + total + "</span>" +
        "</div>" +
        '<div class="progress-track progress-track-sm">' +
          '<div class="progress-fill ' + barClass + '" style="width:' + pct + '%"></div>' +
        "</div>" +
      "</div>"
    );
  }

  function renderWordOfTheDay() {
    var container = document.getElementById("view-word-of-day");
    if (!container) return;

    var wotd = WW.getWordOfTheDay();
    var learned = WW.storage.isLearned(wotd.id);
    var bookmarked = WW.storage.isBookmarked(wotd.id);
    var recentDays = WW.getRecentDailyWords(5);
    var esc = WW.ui.escapeHtml;

    var fullDate = new Date().toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });

    var recentHtml = '<div class="mini-word-list">';
    for (var i = 0; i < recentDays.length; i++) {
      var entry = recentDays[i];
      var entryLearned = WW.storage.isLearned(entry.word.id);
      recentHtml +=
        '<button type="button" class="mini-word-item" data-open-word="' + entry.word.id + '">' +
          "<div>" +
            '<div class="mini-word-name">' + esc(entry.word.word) + "</div>" +
            '<div class="mini-word-sub">' + esc(WW.ui.formatDate(entry.date)) + " &middot; " + esc(entry.word.category) + "</div>" +
          "</div>" +
          '<span class="badge ' + (entryLearned ? "badge-learned" : WW.ui.getDifficultyBadgeClass(entry.word.difficulty)) + '">' +
            (entryLearned ? "Learned" : esc(entry.word.difficulty)) +
          "</span>" +
        "</button>";
    }
    recentHtml += "</div>";

    container.innerHTML =
      '<div class="page-header">' +
        "<div>" +
          '<h2 class="page-title">Word of the Day</h2>' +
          '<p class="page-subtitle">A curated word selected deterministically for today. It stays the same all day and refreshes tomorrow.</p>' +
        "</div>" +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-secondary" data-nav="vocabulary">' +
            WW.icon("book-open") + "Browse Library" +
          "</button>" +
        "</div>" +
      "</div>" +

      '<div class="wotd-page-grid">' +
        '<article class="card wotd-feature-card">' +
          '<span class="wotd-feature-date">' + WW.icon("calendar") + esc(fullDate) + "</span>" +
          '<h3 class="wotd-feature-word">' + esc(wotd.word) + "</h3>" +
          '<div class="wotd-feature-phonetic">' +
            '<span class="phonetic-chip">' + esc(wotd.pronunciation) + "</span>" +
            '<span class="badge badge-primary">' + esc(wotd.partOfSpeech) + "</span>" +
            '<span class="badge ' + WW.ui.getDifficultyBadgeClass(wotd.difficulty) + '">' + esc(wotd.difficulty) + "</span>" +
            '<span class="badge badge-neutral">' + esc(wotd.category) + "</span>" +
          "</div>" +

          '<div class="wotd-section-block">' +
            '<div class="detail-label">Definition</div>' +
            '<p class="detail-meaning">' + esc(wotd.meaning) + "</p>" +
          "</div>" +

          '<div class="wotd-section-block">' +
            '<div class="detail-label">Simple Explanation</div>' +
            '<p class="detail-explanation">' + esc(wotd.explanation) + "</p>" +
          "</div>" +

          '<div class="wotd-section-block">' +
            '<div class="detail-label">Example in Context</div>' +
            '<div class="example-box">&ldquo;' + esc(wotd.example) + "&rdquo;</div>" +
          "</div>" +

          '<div class="wotd-feature-actions">' +
            '<button type="button" class="btn btn-secondary" id="wotd-speak-btn">' +
              WW.icon("volume-2") + "Pronounce" +
            "</button>" +
            '<button type="button" class="btn ' + (learned ? "btn-success" : "btn-primary") + '" data-wotd-learn="' + wotd.id + '">' +
              WW.icon(learned ? "check-circle" : "check") + (learned ? "Marked as Learned" : "Mark as Learned") +
            "</button>" +
            '<button type="button" class="btn ' + (bookmarked ? "btn-soft" : "btn-secondary") + '" data-toggle-bookmark="' + wotd.id + '">' +
              WW.icon(bookmarked ? "bookmark-filled" : "bookmark") + (bookmarked ? "Bookmarked" : "Save Bookmark") +
            "</button>" +
            '<button type="button" class="btn btn-ghost" data-open-word="' + wotd.id + '">' +
              "Full Details" + WW.icon("arrow-right") +
            "</button>" +
          "</div>" +
        "</article>" +

        '<div class="wotd-side-stack">' +
          '<div class="card card-pad">' +
            '<div class="card-header">' +
              "<div>" +
                '<h3 class="card-title">Recent Daily Words</h3>' +
                '<p class="card-subtitle">Catch up on previous days</p>' +
              "</div>" +
            "</div>" +
            recentHtml +
          "</div>" +
          '<div class="card card-pad">' +
            '<div class="card-header">' +
              "<div>" +
                '<h3 class="card-title">Daily Learning Tip</h3>' +
              "</div>" +
            "</div>" +
            '<p class="detail-explanation" style="font-size:0.875rem;">Try writing one original sentence using <strong>' + esc(wotd.word) + '</strong> today, then test your recall with a quick 5-question quiz.</p>' +
            '<div style="margin-top:14px;">' +
              '<button type="button" class="btn btn-soft btn-sm" data-nav="quiz">' +
                WW.icon("brain") + "Start Practice Quiz" +
              "</button>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var speakBtn = document.getElementById("wotd-speak-btn");
    if (speakBtn) {
      speakBtn.addEventListener("click", function () {
        WW.ui.speakWord(wotd.word);
      });
    }
    bindWotdLearnButtons(container);
  }

  function bindWotdLearnButtons(scope) {
    var btns = scope.querySelectorAll("[data-wotd-learn]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        var id = Number(this.getAttribute("data-wotd-learn"));
        var word = WW.getWordById(id);
        if (!word) return;
        var added = WW.storage.toggleLearned(id);
        WW.ui.toast(
          added ? '"' + word.word + '" marked as learned.' : '"' + word.word + '" unmarked as learned.',
          added ? "success" : "info"
        );
        if (WW.refreshAllViews) WW.refreshAllViews();
      });
    }
  }

  WW.dashboard = {
    render: renderDashboard
  };

  WW.wotd = {
    render: renderWordOfTheDay
  };
})((window.WordWise = window.WordWise || {}));
