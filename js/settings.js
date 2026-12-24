/* ==========================================================================
   WordWise — Settings View
   Theme preference toggle and safe destructive reset controls with
   confirmation dialogs.
   ========================================================================== */

(function (WW) {
  "use strict";

  function render() {
    var container = document.getElementById("view-settings");
    if (!container) return;

    var theme = WW.storage.getTheme();
    var stats = WW.storage.getStats();

    container.innerHTML =
      '<div class="page-header">' +
        "<div>" +
          '<h2 class="page-title">Settings</h2>' +
          '<p class="page-subtitle">Personalize your reading experience and manage locally stored learning data.</p>' +
        "</div>" +
      "</div>" +

      '<div class="settings-grid">' +
        '<div class="card card-pad">' +
          '<div class="card-header">' +
            "<div>" +
              '<h3 class="card-title">Appearance</h3>' +
              '<p class="card-subtitle">Choose how WordWise looks on this device</p>' +
            "</div>" +
          "</div>" +
          '<div class="setting-row">' +
            "<div>" +
              '<div class="setting-title">Color Theme</div>' +
              '<div class="setting-desc">Switch between the crisp light workspace and the low-glare dark mode. Your choice is saved automatically.</div>' +
            "</div>" +
            '<div class="theme-segment" role="group" aria-label="Color theme selection">' +
              '<button type="button" class="theme-seg-btn' + (theme === "light" ? " is-active" : "") + '" data-set-theme="light" aria-pressed="' + (theme === "light" ? "true" : "false") + '">' +
                WW.icon("sun") + "Light" +
              "</button>" +
              '<button type="button" class="theme-seg-btn' + (theme === "dark" ? " is-active" : "") + '" data-set-theme="dark" aria-pressed="' + (theme === "dark" ? "true" : "false") + '">' +
                WW.icon("moon") + "Dark" +
              "</button>" +
            "</div>" +
          "</div>" +
        "</div>" +

        '<div class="card card-pad">' +
          '<div class="card-header">' +
            "<div>" +
              '<h3 class="card-title">Data Management</h3>' +
              '<p class="card-subtitle">All records are stored locally in your browser using Local Storage</p>' +
            "</div>" +
          "</div>" +

          '<div class="setting-row">' +
            "<div>" +
              '<div class="setting-title">Reset Learning Progress</div>' +
              '<div class="setting-desc">Unmark all <strong>' + stats.learnedCount + '</strong> learned words. Bookmarks and quiz history will be kept.</div>' +
            "</div>" +
            '<button type="button" class="btn btn-secondary btn-sm" id="btn-reset-learned" ' + (stats.learnedCount === 0 ? "disabled" : "") + ">" +
              WW.icon("rotate-ccw") + "Reset Progress" +
            "</button>" +
          "</div>" +

          '<div class="setting-row">' +
            "<div>" +
              '<div class="setting-title">Clear Quiz History</div>' +
              '<div class="setting-desc">Delete all <strong>' + stats.quizzesCount + '</strong> recorded quiz attempts and reset score statistics.</div>' +
            "</div>" +
            '<button type="button" class="btn btn-secondary btn-sm" id="btn-clear-quizzes" ' + (stats.quizzesCount === 0 ? "disabled" : "") + ">" +
              WW.icon("trash-2") + "Clear History" +
            "</button>" +
          "</div>" +

          '<div class="setting-row">' +
            "<div>" +
              '<div class="setting-title">Clear Bookmarks</div>' +
              '<div class="setting-desc">Remove all <strong>' + stats.bookmarkedCount + '</strong> saved words from your bookmarks collection.</div>' +
            "</div>" +
            '<button type="button" class="btn btn-secondary btn-sm" id="btn-clear-bookmarks" ' + (stats.bookmarkedCount === 0 ? "disabled" : "") + ">" +
              WW.icon("bookmark") + "Clear Bookmarks" +
            "</button>" +
          "</div>" +

          '<div class="setting-row">' +
            "<div>" +
              '<div class="setting-title" style="color:var(--danger);">Reset All Application Data</div>' +
              '<div class="setting-desc">Permanently erase learned words, bookmarks, quiz history, and preferences, restoring WordWise to a fresh state.</div>' +
            "</div>" +
            '<button type="button" class="btn btn-danger-outline btn-sm" id="btn-reset-all">' +
              WW.icon("alert-triangle") + "Reset All Data" +
            "</button>" +
          "</div>" +
        "</div>" +

        '<div class="card card-pad">' +
          '<div class="card-header">' +
            "<div>" +
              '<h3 class="card-title">About WordWise</h3>' +
              '<p class="card-subtitle">Academic project information</p>' +
            "</div>" +
          "</div>" +
          '<div class="about-kv">' +
            '<div class="about-kv-item">' +
              '<div class="about-kv-label">Platform</div>' +
              '<div class="about-kv-val">WordWise — English Vocabulary Platform</div>' +
            "</div>" +
            '<div class="about-kv-item">' +
              '<div class="about-kv-label">College</div>' +
              '<div class="about-kv-val">English Learning Studio</div>' +
            "</div>" +
            '<div class="about-kv-item">' +
              '<div class="about-kv-label">Vocabulary Database</div>' +
              '<div class="about-kv-val">' + WW.WORDS.length + " words &middot; " + WW.CATEGORIES.length + " categories</div>" +
            "</div>" +
            '<div class="about-kv-item">' +
              '<div class="about-kv-label">Technology Stack</div>' +
              '<div class="about-kv-val">HTML5 &middot; CSS3 &middot; Vanilla ES6+ JS &middot; Local Storage</div>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var themeBtns = container.querySelectorAll("[data-set-theme]");
    for (var i = 0; i < themeBtns.length; i++) {
      themeBtns[i].addEventListener("click", function () {
        var next = this.getAttribute("data-set-theme");
        WW.storage.setTheme(next);
        WW.ui.toast("Switched to " + next + " theme.", "info");
        render();
      });
    }

    document.getElementById("btn-reset-learned").addEventListener("click", function () {
      WW.ui.openConfirm({
        title: "Reset learning progress?",
        message: "This will unmark all " + stats.learnedCount + " learned words. Your bookmarks and quiz history will remain untouched.",
        confirmLabel: "Reset Progress",
        onConfirm: function () {
          WW.storage.resetLearned();
          WW.ui.toast("Learning progress has been reset.", "info");
          if (WW.refreshAllViews) WW.refreshAllViews();
        }
      });
    });

    document.getElementById("btn-clear-quizzes").addEventListener("click", function () {
      WW.ui.openConfirm({
        title: "Clear quiz history?",
        message: "This will delete all " + stats.quizzesCount + " quiz records and reset your average and highest quiz scores.",
        confirmLabel: "Clear History",
        onConfirm: function () {
          WW.storage.clearQuizHistory();
          WW.ui.toast("Quiz history cleared.", "info");
          if (WW.refreshAllViews) WW.refreshAllViews();
        }
      });
    });

    document.getElementById("btn-clear-bookmarks").addEventListener("click", function () {
      WW.ui.openConfirm({
        title: "Clear all bookmarks?",
        message: "This will remove all " + stats.bookmarkedCount + " bookmarked words from your saved list.",
        confirmLabel: "Clear Bookmarks",
        onConfirm: function () {
          WW.storage.clearBookmarks();
          WW.ui.toast("All bookmarks cleared.", "info");
          if (WW.refreshAllViews) WW.refreshAllViews();
        }
      });
    });

    document.getElementById("btn-reset-all").addEventListener("click", function () {
      WW.ui.openConfirm({
        title: "Reset all WordWise data?",
        message: "This permanently clears learned words, bookmarks, quiz history, and preferences, and switches back to the default light theme. This action cannot be undone.",
        confirmLabel: "Reset Everything",
        onConfirm: function () {
          WW.storage.resetAll();
          WW.app.syncSidebarState();
          WW.ui.toast("All application data has been reset.", "success");
          if (WW.refreshAllViews) WW.refreshAllViews();
        }
      });
    });
  }

  WW.settings = {
    render: render
  };
})((window.WordWise = window.WordWise || {}));
