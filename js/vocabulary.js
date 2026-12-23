/* ==========================================================================
   WordWise — Vocabulary Library & Bookmarks Views
   Features: Instant search (word/meaning/explanation), combined filters,
   alphabetical sorting, status tabs (All/Learned/Bookmarked/Unlearned),
   Grid/List toggle, and full persistence.
   ========================================================================== */

(function (WW) {
  "use strict";

  var state = {
    query: "",
    category: "all",
    difficulty: "all",
    sort: "az",
    status: "all", // all | learned | bookmarked | unlearned
    viewMode: "grid"
  };

  function getFilteredWords() {
    var learnedIds = WW.storage.getLearnedIds();
    var bookmarkedIds = WW.storage.getBookmarkedIds();
    var q = state.query.trim().toLowerCase();

    var results = WW.WORDS.filter(function (item) {
      if (state.status === "learned" && learnedIds.indexOf(item.id) === -1) return false;
      if (state.status === "bookmarked" && bookmarkedIds.indexOf(item.id) === -1) return false;
      if (state.status === "unlearned" && learnedIds.indexOf(item.id) !== -1) return false;
      if (state.category !== "all" && item.category !== state.category) return false;
      if (state.difficulty !== "all" && item.difficulty !== state.difficulty) return false;
      if (q) {
        var hay = (item.word + " " + item.meaning + " " + item.explanation + " " + item.category).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    results.sort(function (a, b) {
      if (state.sort === "za") return b.word.localeCompare(a.word);
      if (state.sort === "difficulty") {
        var order = { Easy: 1, Medium: 2, Hard: 3 };
        var diff = (order[a.difficulty] || 9) - (order[b.difficulty] || 9);
        return diff !== 0 ? diff : a.word.localeCompare(b.word);
      }
      return a.word.localeCompare(b.word);
    });

    return results;
  }

  function renderVocabularyShell(container) {
    var prefs = WW.storage.getPrefs();
    state.viewMode = prefs.vocabViewMode === "list" ? "list" : "grid";
    var esc = WW.ui.escapeHtml;

    var categoryOptions = '<option value="all">All Categories</option>';
    for (var i = 0; i < WW.CATEGORIES.length; i++) {
      var cat = WW.CATEGORIES[i];
      categoryOptions += '<option value="' + esc(cat) + '">' + esc(cat) + "</option>";
    }

    container.innerHTML =
      '<div class="page-header">' +
        "<div>" +
          '<h2 class="page-title">Vocabulary Library</h2>' +
          '<p class="page-subtitle">Browse ' + WW.WORDS.length + ' curated words across academic, professional, daily, and communication topics.</p>' +
        "</div>" +
        '<div class="page-actions">' +
          '<div class="tabs" role="tablist" aria-label="Filter vocabulary status">' +
            '<button type="button" class="tab-btn is-active" role="tab" data-status-tab="all">All <span class="tab-count" id="tab-count-all">0</span></button>' +
            '<button type="button" class="tab-btn" role="tab" data-status-tab="learned">Learned <span class="tab-count" id="tab-count-learned">0</span></button>' +
            '<button type="button" class="tab-btn" role="tab" data-status-tab="bookmarked">Bookmarked <span class="tab-count" id="tab-count-bookmarked">0</span></button>' +
            '<button type="button" class="tab-btn" role="tab" data-status-tab="unlearned">To Learn <span class="tab-count" id="tab-count-unlearned">0</span></button>' +
          "</div>" +
        "</div>" +
      "</div>" +

      '<div class="card toolbar-card">' +
        '<div class="toolbar-row">' +
          '<div class="search-input-wrap">' +
            '<span class="search-icon">' + WW.icon("search") + "</span>" +
            '<input type="search" class="input" id="vocab-search-input" placeholder="Search by word, meaning, or topic..." aria-label="Search vocabulary words or meanings" />' +
            '<button type="button" class="search-clear-btn" id="vocab-search-clear" aria-label="Clear search" hidden>' + WW.icon("x") + "</button>" +
          "</div>" +
          '<div class="toolbar-filters">' +
            '<select class="select" id="vocab-category-filter" aria-label="Filter by category">' + categoryOptions + "</select>" +
            '<select class="select" id="vocab-difficulty-filter" aria-label="Filter by difficulty">' +
              '<option value="all">All Difficulties</option>' +
              '<option value="Easy">Easy</option>' +
              '<option value="Medium">Medium</option>' +
              '<option value="Hard">Hard</option>' +
            "</select>" +
            '<select class="select" id="vocab-sort-select" aria-label="Sort words">' +
              '<option value="az">Sort: A &rarr; Z</option>' +
              '<option value="za">Sort: Z &rarr; A</option>' +
              '<option value="difficulty">Sort: Difficulty</option>' +
            "</select>" +
          "</div>" +
        "</div>" +
      "</div>" +

      '<div class="toolbar-summary">' +
        '<span id="vocab-results-summary">Showing 0 words</span>' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<button type="button" class="btn btn-ghost btn-sm" id="vocab-reset-filters-btn" hidden>' + WW.icon("rotate-ccw") + "Clear Filters</button>" +
          '<div class="view-toggle" role="group" aria-label="Layout toggle">' +
            '<button type="button" data-view-mode="grid" aria-label="Grid view" title="Grid view">' + WW.icon("grid") + "</button>" +
            '<button type="button" data-view-mode="list" aria-label="List view" title="List view">' + WW.icon("list") + "</button>" +
          "</div>" +
        "</div>" +
      "</div>" +

      '<div id="vocab-results-container"></div>';

    var searchInput = document.getElementById("vocab-search-input");
    var clearBtn = document.getElementById("vocab-search-clear");
    var catSelect = document.getElementById("vocab-category-filter");
    var diffSelect = document.getElementById("vocab-difficulty-filter");
    var sortSelect = document.getElementById("vocab-sort-select");
    var resetBtn = document.getElementById("vocab-reset-filters-btn");

    searchInput.addEventListener("input", function () {
      state.query = this.value;
      clearBtn.hidden = !state.query;
      renderResults();
    });

    clearBtn.addEventListener("click", function () {
      state.query = "";
      searchInput.value = "";
      clearBtn.hidden = true;
      searchInput.focus();
      renderResults();
    });

    catSelect.addEventListener("change", function () {
      state.category = this.value;
      renderResults();
    });

    diffSelect.addEventListener("change", function () {
      state.difficulty = this.value;
      renderResults();
    });

    sortSelect.addEventListener("change", function () {
      state.sort = this.value;
      renderResults();
    });

    resetBtn.addEventListener("click", function () {
      resetFilters();
    });

    var tabs = container.querySelectorAll("[data-status-tab]");
    for (var t = 0; t < tabs.length; t++) {
      tabs[t].addEventListener("click", function () {
        state.status = this.getAttribute("data-status-tab");
        renderResults();
      });
    }

    var modeBtns = container.querySelectorAll("[data-view-mode]");
    for (var m = 0; m < modeBtns.length; m++) {
      modeBtns[m].addEventListener("click", function () {
        state.viewMode = this.getAttribute("data-view-mode");
        WW.storage.setPref("vocabViewMode", state.viewMode);
        renderResults();
      });
    }

    container.setAttribute("data-initialized", "true");
  }

  function resetFilters() {
    state.query = "";
    state.category = "all";
    state.difficulty = "all";
    state.sort = "az";
    state.status = "all";
    syncControls();
    renderResults();
  }

  function syncControls() {
    var searchInput = document.getElementById("vocab-search-input");
    var clearBtn = document.getElementById("vocab-search-clear");
    var catSelect = document.getElementById("vocab-category-filter");
    var diffSelect = document.getElementById("vocab-difficulty-filter");
    var sortSelect = document.getElementById("vocab-sort-select");

    if (searchInput) searchInput.value = state.query;
    if (clearBtn) clearBtn.hidden = !state.query;
    if (catSelect) catSelect.value = state.category;
    if (diffSelect) diffSelect.value = state.difficulty;
    if (sortSelect) sortSelect.value = state.sort;
  }

  function renderResults() {
    var container = document.getElementById("view-vocabulary");
    var resultsEl = document.getElementById("vocab-results-container");
    if (!container || !resultsEl) return;

    var stats = WW.storage.getStats();
    var countAll = document.getElementById("tab-count-all");
    var countLearned = document.getElementById("tab-count-learned");
    var countBookmarked = document.getElementById("tab-count-bookmarked");
    var countUnlearned = document.getElementById("tab-count-unlearned");
    if (countAll) countAll.textContent = stats.totalWords;
    if (countLearned) countLearned.textContent = stats.learnedCount;
    if (countBookmarked) countBookmarked.textContent = stats.bookmarkedCount;
    if (countUnlearned) countUnlearned.textContent = stats.remainingCount;

    var tabs = container.querySelectorAll("[data-status-tab]");
    for (var t = 0; t < tabs.length; t++) {
      var isActive = tabs[t].getAttribute("data-status-tab") === state.status;
      tabs[t].classList.toggle("is-active", isActive);
      tabs[t].setAttribute("aria-selected", isActive ? "true" : "false");
    }

    var modeBtns = container.querySelectorAll("[data-view-mode]");
    for (var m = 0; m < modeBtns.length; m++) {
      var activeMode = modeBtns[m].getAttribute("data-view-mode") === state.viewMode;
      modeBtns[m].classList.toggle("is-active", activeMode);
      modeBtns[m].setAttribute("aria-pressed", activeMode ? "true" : "false");
    }

    var hasFilters =
      state.query.trim() !== "" ||
      state.category !== "all" ||
      state.difficulty !== "all" ||
      state.status !== "all";
    var resetBtn = document.getElementById("vocab-reset-filters-btn");
    if (resetBtn) resetBtn.hidden = !hasFilters;

    var words = getFilteredWords();
    var summary = document.getElementById("vocab-results-summary");
    if (summary) {
      summary.textContent =
        "Showing " + words.length + (words.length === 1 ? " word" : " words") +
        (hasFilters ? " (filtered from " + WW.WORDS.length + ")" : "");
    }

    if (words.length === 0) {
      var emptyTitle = "No matching words found";
      var emptyDesc = "Try adjusting your search query or clearing one of the active filters.";
      var emptyAction = '<button type="button" class="btn btn-primary btn-sm" id="empty-reset-filters">' + WW.icon("rotate-ccw") + "Reset Filters</button>";

      if (!state.query.trim() && state.category === "all" && state.difficulty === "all") {
        if (state.status === "learned") {
          emptyTitle = "No learned words yet";
          emptyDesc = "Open any vocabulary card and click the checkmark to mark words you have mastered.";
          emptyAction = '<button type="button" class="btn btn-primary btn-sm" id="empty-show-all">Browse All Words</button>';
        } else if (state.status === "bookmarked") {
          emptyTitle = "No bookmarked words yet";
          emptyDesc = "Tap the bookmark icon on any word card to save favorites for quick revision.";
          emptyAction = '<button type="button" class="btn btn-primary btn-sm" id="empty-show-all">Browse All Words</button>';
        } else if (state.status === "unlearned") {
          emptyTitle = "You mastered every word!";
          emptyDesc = "Congratulations — all " + WW.WORDS.length + " vocabulary words are marked as learned.";
          emptyAction = '<button type="button" class="btn btn-primary btn-sm" data-nav="quiz">' + WW.icon("brain") + "Take a Review Quiz</button>";
        }
      }

      resultsEl.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-icon">' + WW.icon("search") + "</div>" +
          '<h3 class="empty-title">' + emptyTitle + "</h3>" +
          '<p class="empty-desc">' + emptyDesc + "</p>" +
          emptyAction +
        "</div>";

      var resetEmpty = document.getElementById("empty-reset-filters");
      if (resetEmpty) resetEmpty.addEventListener("click", resetFilters);
      var showAllBtn = document.getElementById("empty-show-all");
      if (showAllBtn) {
        showAllBtn.addEventListener("click", function () {
          state.status = "all";
          renderResults();
        });
      }
      return;
    }

    var gridClass = state.viewMode === "list" ? "vocab-list" : "vocab-grid";
    var cards = "";
    for (var i = 0; i < words.length; i++) {
      cards += WW.ui.renderWordCard(words[i]);
    }
    resultsEl.innerHTML = '<div class="' + gridClass + '">' + cards + "</div>";
  }

  function renderVocabulary(presetStatus) {
    var container = document.getElementById("view-vocabulary");
    if (!container) return;
    if (!container.getAttribute("data-initialized")) {
      renderVocabularyShell(container);
    }
    if (presetStatus) {
      state.status = presetStatus;
      syncControls();
    }
    renderResults();
  }

  function focusSearch() {
    renderVocabulary();
    var input = document.getElementById("vocab-search-input");
    if (input) {
      input.focus();
      input.select();
    }
  }

  // Bookmarks Dedicated Section
  function renderBookmarks() {
    var container = document.getElementById("view-bookmarks");
    if (!container) return;

    var ids = WW.storage.getBookmarkedIds();
    var words = ids
      .map(function (id) { return WW.getWordById(id); })
      .filter(Boolean)
      .sort(function (a, b) { return a.word.localeCompare(b.word); });

    var bodyHtml = "";
    if (words.length === 0) {
      bodyHtml =
        '<div class="empty-state">' +
          '<div class="empty-icon">' + WW.icon("bookmark") + "</div>" +
          '<h3 class="empty-title">Your bookmark list is empty</h3>' +
          '<p class="empty-desc">Save tricky or favorite vocabulary words while browsing the library so you can revise them quickly anytime.</p>' +
          '<button type="button" class="btn btn-primary btn-sm" data-nav="vocabulary">' + WW.icon("book-open") + "Explore Vocabulary</button>" +
        "</div>";
    } else {
      var cards = "";
      for (var i = 0; i < words.length; i++) {
        cards += WW.ui.renderWordCard(words[i]);
      }
      bodyHtml = '<div class="vocab-grid">' + cards + "</div>";
    }

    container.innerHTML =
      '<div class="page-header">' +
        "<div>" +
          '<h2 class="page-title">Bookmarks &amp; Saved Words</h2>' +
          '<p class="page-subtitle">' +
            (words.length > 0
              ? "You have " + words.length + (words.length === 1 ? " saved word" : " saved words") + " ready for quick review."
              : "Keep your favorite and challenging words together in one place.") +
          "</p>" +
        "</div>" +
        (words.length > 0
          ? '<div class="page-actions">' +
              '<button type="button" class="btn btn-danger-outline btn-sm" id="bookmarks-clear-all-btn">' +
                WW.icon("trash-2") + "Clear All Bookmarks" +
              "</button>" +
            "</div>"
          : "") +
      "</div>" +
      bodyHtml;

    var clearBtn = document.getElementById("bookmarks-clear-all-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        WW.ui.openConfirm({
          title: "Clear all bookmarks?",
          message: "This will remove all " + words.length + " bookmarked words from your saved list. Your learned progress and quiz history will stay intact.",
          confirmLabel: "Clear Bookmarks",
          onConfirm: function () {
            WW.storage.clearBookmarks();
            WW.ui.toast("All bookmarks cleared.", "info");
            if (WW.refreshAllViews) WW.refreshAllViews();
          }
        });
      });
    }
  }

  WW.vocabulary = {
    render: renderVocabulary,
    refresh: renderResults,
    focusSearch: focusSearch,
    resetFilters: resetFilters
  };

  WW.bookmarks = {
    render: renderBookmarks
  };
})((window.WordWise = window.WordWise || {}));
