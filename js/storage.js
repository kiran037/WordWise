/* ==========================================================================
   WordWise — Safe Local Storage Persistence Layer
   Stores learned words, bookmarks, quiz history, theme, and UI preferences.
   ========================================================================== */

(function (WW) {
  "use strict";

  var KEYS = {
    LEARNED: "wordwise_learned_words",
    BOOKMARKS: "wordwise_bookmarked_words",
    QUIZ_HISTORY: "wordwise_quiz_history",
    THEME: "wordwise_theme",
    PREFS: "wordwise_preferences"
  };

  var DEFAULT_PREFS = {
    sidebarCollapsed: false,
    vocabViewMode: "grid"
  };

  function safeRead(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      var parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function sanitizeIdArray(arr) {
    if (!Array.isArray(arr)) return [];
    var validSet = {};
    for (var i = 0; i < WW.WORDS.length; i++) {
      validSet[WW.WORDS[i].id] = true;
    }
    var seen = {};
    var out = [];
    for (var j = 0; j < arr.length; j++) {
      var id = Number(arr[j]);
      if (validSet[id] && !seen[id]) {
        seen[id] = true;
        out.push(id);
      }
    }
    return out;
  }

  WW.storage = {
    // Learned Words
    getLearnedIds: function () {
      return sanitizeIdArray(safeRead(KEYS.LEARNED, []));
    },

    isLearned: function (id) {
      return this.getLearnedIds().indexOf(Number(id)) !== -1;
    },

    toggleLearned: function (id) {
      var numId = Number(id);
      var ids = this.getLearnedIds();
      var idx = ids.indexOf(numId);
      var added = false;
      if (idx === -1) {
        ids.push(numId);
        added = true;
      } else {
        ids.splice(idx, 1);
      }
      safeWrite(KEYS.LEARNED, ids);
      return added;
    },

    resetLearned: function () {
      safeWrite(KEYS.LEARNED, []);
    },

    // Bookmarked Words
    getBookmarkedIds: function () {
      return sanitizeIdArray(safeRead(KEYS.BOOKMARKS, []));
    },

    isBookmarked: function (id) {
      return this.getBookmarkedIds().indexOf(Number(id)) !== -1;
    },

    toggleBookmark: function (id) {
      var numId = Number(id);
      var ids = this.getBookmarkedIds();
      var idx = ids.indexOf(numId);
      var added = false;
      if (idx === -1) {
        ids.push(numId);
        added = true;
      } else {
        ids.splice(idx, 1);
      }
      safeWrite(KEYS.BOOKMARKS, ids);
      return added;
    },

    clearBookmarks: function () {
      safeWrite(KEYS.BOOKMARKS, []);
    },

    // Quiz History
    getQuizHistory: function () {
      var raw = safeRead(KEYS.QUIZ_HISTORY, []);
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (item) {
        return item && typeof item.score === "number" && typeof item.total === "number" && item.total > 0;
      });
    },

    addQuizResult: function (record) {
      var history = this.getQuizHistory();
      history.unshift(record);
      // Keep the most recent 100 quiz attempts
      if (history.length > 100) {
        history = history.slice(0, 100);
      }
      safeWrite(KEYS.QUIZ_HISTORY, history);
      return record;
    },

    clearQuizHistory: function () {
      safeWrite(KEYS.QUIZ_HISTORY, []);
    },

    // Theme (stored as plain string so initial head script reads it synchronously without flicker)
    getTheme: function () {
      try {
        var val = localStorage.getItem(KEYS.THEME);
        return val === "dark" ? "dark" : "light";
      } catch (err) {
        return "light";
      }
    },

    setTheme: function (theme) {
      var normalized = theme === "dark" ? "dark" : "light";
      try {
        localStorage.setItem(KEYS.THEME, normalized);
      } catch (err) {
        // Ignore storage quota errors
      }
      document.documentElement.setAttribute("data-theme", normalized);
      return normalized;
    },

    // UI Preferences
    getPrefs: function () {
      var stored = safeRead(KEYS.PREFS, {});
      return Object.assign({}, DEFAULT_PREFS, stored && typeof stored === "object" ? stored : {});
    },

    setPref: function (key, value) {
      var prefs = this.getPrefs();
      prefs[key] = value;
      safeWrite(KEYS.PREFS, prefs);
      return prefs;
    },

    // Full Reset (preserves nothing; resets theme back to default light)
    resetAll: function () {
      try {
        localStorage.removeItem(KEYS.LEARNED);
        localStorage.removeItem(KEYS.BOOKMARKS);
        localStorage.removeItem(KEYS.QUIZ_HISTORY);
        localStorage.removeItem(KEYS.PREFS);
        localStorage.setItem(KEYS.THEME, "light");
      } catch (err) {
        // Ignore
      }
      document.documentElement.setAttribute("data-theme", "light");
    },

    // Aggregate Stats computed dynamically from actual stored data
    getStats: function () {
      var totalWords = WW.WORDS.length;
      var learnedIds = this.getLearnedIds();
      var bookmarkedIds = this.getBookmarkedIds();
      var history = this.getQuizHistory();

      var learnedCount = learnedIds.length;
      var remainingCount = Math.max(0, totalWords - learnedCount);
      var masteryPct = totalWords > 0 ? Math.round((learnedCount / totalWords) * 100) : 0;

      var quizzesCount = history.length;
      var avgScore = 0;
      var highestScore = 0;
      if (quizzesCount > 0) {
        var sum = 0;
        for (var i = 0; i < history.length; i++) {
          var pct = typeof history[i].percentage === "number"
            ? history[i].percentage
            : Math.round((history[i].score / history[i].total) * 100);
          sum += pct;
          if (pct > highestScore) highestScore = pct;
        }
        avgScore = Math.round(sum / quizzesCount);
      }

      return {
        totalWords: totalWords,
        learnedCount: learnedCount,
        remainingCount: remainingCount,
        bookmarkedCount: bookmarkedIds.length,
        masteryPct: masteryPct,
        quizzesCount: quizzesCount,
        avgScore: avgScore,
        highestScore: highestScore,
        history: history,
        learnedIds: learnedIds,
        bookmarkedIds: bookmarkedIds
      };
    }
  };
})((window.WordWise = window.WordWise || {}));
