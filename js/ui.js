/* ==========================================================================
   WordWise — Shared UI Helpers (Modals, Toasts, Confirm Dialog, Speech)
   ========================================================================== */

(function (WW) {
  "use strict";

  var confirmCallback = null;
  var currentModalWordId = null;

  function escapeHtml(str) {
    return String(str === undefined || str === null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(isoOrDate) {
    var d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  function formatDateTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    }) + " · " + d.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function getDifficultyBadgeClass(difficulty) {
    var d = String(difficulty || "").toLowerCase();
    if (d === "easy") return "badge-easy";
    if (d === "medium") return "badge-medium";
    if (d === "hard") return "badge-hard";
    return "badge-neutral";
  }

  function getGreeting() {
    var hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }

  function speakWord(text) {
    if (!("speechSynthesis" in window) || !text) {
      WW.ui.toast("Audio pronunciation is not supported in this browser.", "info");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = 0.92;
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      WW.ui.toast("Could not play audio pronunciation.", "error");
    }
  }

  function toast(message, type) {
    var region = document.getElementById("toast-region");
    if (!region) return;
    var kind = type || "info";
    var iconName = kind === "success" ? "check-circle" : kind === "error" ? "x-circle" : "info";
    var el = document.createElement("div");
    el.className = "toast is-" + kind;
    el.setAttribute("role", "status");
    el.innerHTML =
      '<span class="toast-icon">' + WW.icon(iconName) + "</span>" +
      "<span>" + escapeHtml(message) + "</span>";
    region.appendChild(el);

    window.setTimeout(function () {
      el.classList.add("is-leaving");
      window.setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 200);
    }, 2800);
  }

  function renderWordCard(item) {
    var learned = WW.storage.isLearned(item.id);
    var bookmarked = WW.storage.isBookmarked(item.id);
    return (
      '<article class="vocab-card' + (learned ? " is-learned" : "") + '" data-card-word="' + item.id + '">' +
        '<div class="vocab-card-top">' +
          '<div class="vocab-card-title-group">' +
            '<h3 class="vocab-word">' +
              '<button type="button" class="vocab-word-btn" data-open-word="' + item.id + '" ' +
              'aria-label="View details for ' + escapeHtml(item.word) + '">' +
              escapeHtml(item.word) +
              "</button>" +
            "</h3>" +
            '<span class="vocab-pos">' + escapeHtml(item.partOfSpeech) + "</span>" +
          "</div>" +
          '<div class="vocab-quick-actions">' +
            '<button type="button" class="icon-btn' + (learned ? " is-learned" : "") + '" ' +
              'data-toggle-learned="' + item.id + '" ' +
              'aria-label="' + (learned ? "Mark as unlearned" : "Mark as learned") + '" ' +
              'aria-pressed="' + (learned ? "true" : "false") + '" ' +
              'title="' + (learned ? "Learned" : "Mark as learned") + '">' +
              WW.icon(learned ? "check-circle" : "check") +
            "</button>" +
            '<button type="button" class="icon-btn' + (bookmarked ? " is-bookmarked" : "") + '" ' +
              'data-toggle-bookmark="' + item.id + '" ' +
              'aria-label="' + (bookmarked ? "Remove bookmark" : "Bookmark word") + '" ' +
              'aria-pressed="' + (bookmarked ? "true" : "false") + '" ' +
              'title="' + (bookmarked ? "Bookmarked" : "Bookmark") + '">' +
              WW.icon(bookmarked ? "bookmark-filled" : "bookmark") +
            "</button>" +
          "</div>" +
        "</div>" +
        '<p class="vocab-meaning">' + escapeHtml(item.meaning) + "</p>" +
        '<div class="vocab-card-footer">' +
          '<span class="vocab-category">' + escapeHtml(item.category) + "</span>" +
          '<div style="display:flex;align-items:center;gap:6px;">' +
            (learned ? '<span class="badge badge-learned">' + WW.icon("check") + "Learned</span>" : "") +
            '<span class="badge ' + getDifficultyBadgeClass(item.difficulty) + '">' + escapeHtml(item.difficulty) + "</span>" +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function renderWordModalBody(item) {
    var learned = WW.storage.isLearned(item.id);
    var bookmarked = WW.storage.isBookmarked(item.id);

    var badgesEl = document.getElementById("word-modal-badges");
    var bodyEl = document.getElementById("word-modal-body");
    var footerEl = document.getElementById("word-modal-footer");

    badgesEl.innerHTML =
      '<span class="badge badge-primary">' + escapeHtml(item.partOfSpeech) + "</span>" +
      '<span class="badge ' + getDifficultyBadgeClass(item.difficulty) + '">' + escapeHtml(item.difficulty) + "</span>" +
      '<span class="badge badge-neutral">' + escapeHtml(item.category) + "</span>" +
      (learned ? '<span class="badge badge-learned">' + WW.icon("check") + "Learned</span>" : "");

    bodyEl.innerHTML =
      '<div class="modal-word-heading">' +
        "<div>" +
          '<h2 class="modal-word-title" id="word-modal-title">' + escapeHtml(item.word) + "</h2>" +
          '<div class="modal-pronunciation-row">' +
            '<span class="phonetic-chip">' + escapeHtml(item.pronunciation) + "</span>" +
            '<button type="button" class="btn btn-secondary btn-sm" id="modal-speak-btn" aria-label="Listen to pronunciation">' +
              WW.icon("volume-2") + "Listen" +
            "</button>" +
          "</div>" +
        "</div>" +
      "</div>" +
      "<div>" +
        '<div class="detail-label">Meaning</div>' +
        '<p class="detail-meaning">' + escapeHtml(item.meaning) + "</p>" +
      "</div>" +
      "<div>" +
        '<div class="detail-label">Simple Explanation</div>' +
        '<p class="detail-explanation">' + escapeHtml(item.explanation) + "</p>" +
      "</div>" +
      "<div>" +
        '<div class="detail-label">Example Sentence</div>' +
        '<div class="example-box">&ldquo;' + escapeHtml(item.example) + "&rdquo;</div>" +
      "</div>";

    footerEl.innerHTML =
      '<div class="modal-footer-group">' +
        '<button type="button" class="btn ' + (learned ? "btn-success" : "btn-primary") + ' btn-sm" id="modal-learned-btn">' +
          WW.icon(learned ? "check-circle" : "check") + (learned ? "Learned" : "Mark as Learned") +
        "</button>" +
        '<button type="button" class="btn ' + (bookmarked ? "btn-soft" : "btn-secondary") + ' btn-sm" id="modal-bookmark-btn">' +
          WW.icon(bookmarked ? "bookmark-filled" : "bookmark") + (bookmarked ? "Bookmarked" : "Bookmark") +
        "</button>" +
      "</div>" +
      '<button type="button" class="btn btn-ghost btn-sm" id="modal-copy-btn">' +
        WW.icon("copy") + "Copy Word" +
      "</button>";

    document.getElementById("modal-speak-btn").addEventListener("click", function () {
      speakWord(item.word);
    });

    document.getElementById("modal-learned-btn").addEventListener("click", function () {
      var nowLearned = WW.storage.toggleLearned(item.id);
      toast(
        nowLearned
          ? '"' + item.word + '" marked as learned.'
          : '"' + item.word + '" removed from learned words.',
        nowLearned ? "success" : "info"
      );
      renderWordModalBody(item);
      if (WW.refreshAllViews) WW.refreshAllViews();
    });

    document.getElementById("modal-bookmark-btn").addEventListener("click", function () {
      var nowBookmarked = WW.storage.toggleBookmark(item.id);
      toast(
        nowBookmarked
          ? '"' + item.word + '" added to bookmarks.'
          : '"' + item.word + '" removed from bookmarks.',
        nowBookmarked ? "success" : "info"
      );
      renderWordModalBody(item);
      if (WW.refreshAllViews) WW.refreshAllViews();
    });

    document.getElementById("modal-copy-btn").addEventListener("click", function () {
      var copyText = item.word + " (" + item.partOfSpeech + ") — " + item.meaning;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(copyText).then(function () {
          toast("Word definition copied to clipboard.", "success");
        }, function () {
          toast("Unable to access clipboard.", "error");
        });
      } else {
        toast("Clipboard copy is unavailable in this browser.", "info");
      }
    });
  }

  function openWordModal(wordId) {
    var item = WW.getWordById(wordId);
    if (!item) return;
    currentModalWordId = item.id;
    var overlay = document.getElementById("word-modal");
    renderWordModalBody(item);
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    var closeBtn = document.getElementById("word-modal-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeWordModal() {
    var overlay = document.getElementById("word-modal");
    if (overlay && !overlay.hidden) {
      overlay.hidden = true;
      currentModalWordId = null;
      if (document.getElementById("confirm-modal").hidden) {
        document.body.style.overflow = "";
      }
    }
  }

  function openConfirm(options) {
    var overlay = document.getElementById("confirm-modal");
    document.getElementById("confirm-modal-title").textContent = options.title || "Confirm Action";
    document.getElementById("confirm-modal-desc").textContent = options.message || "Are you sure?";
    var okBtn = document.getElementById("confirm-ok-btn");
    okBtn.textContent = options.confirmLabel || "Confirm";
    okBtn.className = "btn " + (options.variant === "primary" ? "btn-primary" : "btn-danger");
    confirmCallback = typeof options.onConfirm === "function" ? options.onConfirm : null;
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    okBtn.focus();
  }

  function closeConfirm() {
    var overlay = document.getElementById("confirm-modal");
    if (overlay && !overlay.hidden) {
      overlay.hidden = true;
      confirmCallback = null;
      if (document.getElementById("word-modal").hidden) {
        document.body.style.overflow = "";
      }
    }
  }

  function initModals() {
    var wordModal = document.getElementById("word-modal");
    var wordClose = document.getElementById("word-modal-close");
    if (wordClose) wordClose.addEventListener("click", closeWordModal);
    if (wordModal) {
      wordModal.addEventListener("click", function (e) {
        if (e.target === wordModal) closeWordModal();
      });
    }

    var confirmModal = document.getElementById("confirm-modal");
    var cancelBtn = document.getElementById("confirm-cancel-btn");
    var okBtn = document.getElementById("confirm-ok-btn");
    if (cancelBtn) cancelBtn.addEventListener("click", closeConfirm);
    if (okBtn) {
      okBtn.addEventListener("click", function () {
        var cb = confirmCallback;
        closeConfirm();
        if (cb) cb();
      });
    }
    if (confirmModal) {
      confirmModal.addEventListener("click", function (e) {
        if (e.target === confirmModal) closeConfirm();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (!document.getElementById("confirm-modal").hidden) {
          closeConfirm();
        } else if (!document.getElementById("word-modal").hidden) {
          closeWordModal();
        }
      }
    });
  }

  WW.ui = {
    escapeHtml: escapeHtml,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    getDifficultyBadgeClass: getDifficultyBadgeClass,
    getGreeting: getGreeting,
    speakWord: speakWord,
    toast: toast,
    renderWordCard: renderWordCard,
    openWordModal: openWordModal,
    closeWordModal: closeWordModal,
    openConfirm: openConfirm,
    closeConfirm: closeConfirm,
    initModals: initModals,
    getCurrentModalWordId: function () { return currentModalWordId; }
  };
})((window.WordWise = window.WordWise || {}));
