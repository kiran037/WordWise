/* ==========================================================================
   WordWise — Main Application Controller & Router
   ========================================================================== */

(function (WW) {
  "use strict";

  var ROUTES = {
    dashboard: { title: "Dashboard", viewId: "view-dashboard" },
    vocabulary: { title: "Vocabulary Library", viewId: "view-vocabulary" },
    "word-of-day": { title: "Word of the Day", viewId: "view-word-of-day" },
    quiz: { title: "Interactive Quiz", viewId: "view-quiz" },
    progress: { title: "Progress Tracking", viewId: "view-progress" },
    bookmarks: { title: "Bookmarks", viewId: "view-bookmarks" },
    settings: { title: "Settings", viewId: "view-settings" }
  };

  var currentRoute = "dashboard";

  function updateChrome() {
    var stats = WW.storage.getStats();
    var wotd = WW.getWordOfTheDay();

    var vocabBadge = document.getElementById("nav-vocab-count");
    var bookmarkBadge = document.getElementById("nav-bookmark-count");
    var progressPct = document.getElementById("sidebar-progress-pct");
    var progressFill = document.getElementById("sidebar-progress-fill");
    var progressMeta = document.getElementById("sidebar-progress-meta");
    var wotdPill = document.getElementById("topbar-wotd-word");

    if (vocabBadge) vocabBadge.textContent = stats.totalWords;
    if (bookmarkBadge) bookmarkBadge.textContent = stats.bookmarkedCount;
    if (progressPct) progressPct.textContent = stats.masteryPct + "%";
    if (progressFill) progressFill.style.width = stats.masteryPct + "%";
    if (progressMeta) progressMeta.textContent = stats.learnedCount + " of " + stats.totalWords + " words learned";
    if (wotdPill) wotdPill.textContent = wotd.word;
  }

  function renderRoute(route, options) {
    var opts = options || {};
    if (route === "dashboard") WW.dashboard.render();
    else if (route === "vocabulary") WW.vocabulary.render(opts.vocabPreset || null);
    else if (route === "word-of-day") WW.wotd.render();
    else if (route === "quiz") WW.quiz.render();
    else if (route === "progress") WW.progress.render();
    else if (route === "bookmarks") WW.bookmarks.render();
    else if (route === "settings") WW.settings.render();
  }

  function navigate(route, options) {
    var target = ROUTES[route] ? route : "dashboard";
    currentRoute = target;

    // Update visible view
    var keys = Object.keys(ROUTES);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var view = document.getElementById(ROUTES[key].viewId);
      if (view) {
        var active = key === target;
        view.hidden = !active;
        view.classList.toggle("is-active", active);
      }
    }

    // Update nav active states
    var navItems = document.querySelectorAll(".sidebar-nav .nav-item[data-nav]");
    for (var n = 0; n < navItems.length; n++) {
      var item = navItems[n];
      var isActive = item.getAttribute("data-nav") === target;
      item.classList.toggle("is-active", isActive);
      if (isActive) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    }

    // Update topbar title & URL hash
    var titleEl = document.getElementById("topbar-title");
    if (titleEl) titleEl.textContent = ROUTES[target].title;

    if (window.location.hash !== "#" + target) {
      try {
        history.replaceState(null, "", "#" + target);
      } catch (e) {
        window.location.hash = target;
      }
    }

    closeMobileSidebar();
    updateChrome();
    renderRoute(target, options);

    // Scroll to top of page (universally compatible across browsers)
    window.scrollTo(0, 0);
  }

  function refreshAllViews(chromeOnly) {
    updateChrome();
    if (chromeOnly) return;
    renderRoute(currentRoute);
    if (currentRoute !== "vocabulary" && WW.vocabulary.refresh) {
      WW.vocabulary.refresh();
    }
  }

  // Sidebar collapse (desktop) & slide-over drawer (mobile)
  function syncSidebarState() {
    var shell = document.getElementById("app-shell");
    var collapseBtn = document.getElementById("sidebar-collapse-btn");
    var brandBtn = document.querySelector(".brand");
    var prefs = WW.storage.getPrefs();
    var collapsed = Boolean(prefs.sidebarCollapsed);
    if (shell) {
      shell.classList.toggle("sidebar-collapsed", collapsed);
    }
    if (collapseBtn) {
      var label = collapsed ? "Expand sidebar" : "Collapse sidebar";
      collapseBtn.setAttribute("aria-label", label);
      collapseBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      collapseBtn.setAttribute("title", label);
      collapseBtn.setAttribute("data-tooltip", label);
    }
    if (brandBtn) {
      brandBtn.setAttribute("title", collapsed ? "Expand sidebar" : "WordWise home");
    }
  }

  function openMobileSidebar() {
    var shell = document.getElementById("app-shell");
    var sidebar = document.getElementById("sidebar");
    var btn = document.getElementById("mobile-menu-btn");
    if (shell) shell.classList.add("sidebar-open");
    if (sidebar) sidebar.classList.add("is-open");
    if (btn) btn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }

  function closeMobileSidebar() {
    var shell = document.getElementById("app-shell");
    var sidebar = document.getElementById("sidebar");
    var btn = document.getElementById("mobile-menu-btn");
    if (shell) shell.classList.remove("sidebar-open");
    if (sidebar) sidebar.classList.remove("is-open");
    if (btn) btn.setAttribute("aria-expanded", "false");
    if (document.getElementById("word-modal").hidden && document.getElementById("confirm-modal").hidden) {
      document.body.style.overflow = "";
    }
  }

  function bindGlobalEvents() {
    // Delegated click handler for navigation, word modal, quick learned & bookmark buttons
    document.addEventListener("click", function (e) {
      var learnedBtn = e.target.closest("[data-toggle-learned]");
      if (learnedBtn) {
        e.stopPropagation();
        var lId = Number(learnedBtn.getAttribute("data-toggle-learned"));
        var lWord = WW.getWordById(lId);
        if (lWord) {
          var added = WW.storage.toggleLearned(lId);
          WW.ui.toast(
            added ? '"' + lWord.word + '" marked as learned.' : '"' + lWord.word + '" removed from learned words.',
            added ? "success" : "info"
          );
          refreshAllViews();
        }
        return;
      }

      var bookmarkBtn = e.target.closest("[data-toggle-bookmark]");
      if (bookmarkBtn) {
        e.stopPropagation();
        var bId = Number(bookmarkBtn.getAttribute("data-toggle-bookmark"));
        var bWord = WW.getWordById(bId);
        if (bWord) {
          var saved = WW.storage.toggleBookmark(bId);
          WW.ui.toast(
            saved ? '"' + bWord.word + '" saved to bookmarks.' : '"' + bWord.word + '" removed from bookmarks.',
            saved ? "success" : "info"
          );
          refreshAllViews();
        }
        return;
      }

      var openWordEl = e.target.closest("[data-open-word]");
      if (openWordEl) {
        var wId = Number(openWordEl.getAttribute("data-open-word"));
        WW.ui.openWordModal(wId);
        return;
      }

      var cardWordEl = e.target.closest("[data-card-word]");
      if (cardWordEl && !e.target.closest("button, a, input, select, textarea")) {
        WW.ui.openWordModal(Number(cardWordEl.getAttribute("data-card-word")));
        return;
      }

      var navEl = e.target.closest("[data-nav]");
      if (navEl) {
        var target = navEl.getAttribute("data-nav");
        var preset = navEl.getAttribute("data-vocab-preset");
        navigate(target, preset ? { vocabPreset: preset } : undefined);
      }
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", function (e) {
      // Escape closes the mobile navigation drawer when no modal is open
      if (e.key === "Escape") {
        var sidebar = document.getElementById("sidebar");
        var wordModal = document.getElementById("word-modal");
        var confirmModal = document.getElementById("confirm-modal");
        if (
          sidebar && sidebar.classList.contains("is-open") &&
          (!wordModal || wordModal.hidden) &&
          (!confirmModal || confirmModal.hidden)
        ) {
          closeMobileSidebar();
          var menuBtn = document.getElementById("mobile-menu-btn");
          if (menuBtn) menuBtn.focus();
          return;
        }
      }

      // Quick search shortcut: '/' jumps straight to vocabulary search
      if (e.key === "/") {
        var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        if (!document.getElementById("word-modal").hidden || !document.getElementById("confirm-modal").hidden) return;
        e.preventDefault();
        navigate("vocabulary");
        WW.vocabulary.focusSearch();
      }
    });

    // Automatically close mobile drawer and unlock body scroll when resizing to desktop
    window.addEventListener("resize", function () {
      var sidebar = document.getElementById("sidebar");
      if (window.innerWidth >= 1024 && sidebar && sidebar.classList.contains("is-open")) {
        closeMobileSidebar();
      }
    });

    // Topbar search button
    var searchBtn = document.getElementById("topbar-search-btn");
    if (searchBtn) {
      searchBtn.addEventListener("click", function () {
        navigate("vocabulary");
        WW.vocabulary.focusSearch();
      });
    }

    // Topbar theme toggle
    var themeBtn = document.getElementById("topbar-theme-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var current = WW.storage.getTheme();
        var next = current === "dark" ? "light" : "dark";
        WW.storage.setTheme(next);
        WW.ui.toast("Switched to " + next + " theme.", "info");
        if (currentRoute === "settings") WW.settings.render();
      });
    }

    // Desktop sidebar collapse button
    var collapseBtn = document.getElementById("sidebar-collapse-btn");
    if (collapseBtn) {
      collapseBtn.addEventListener("click", function () {
        var prefs = WW.storage.getPrefs();
        WW.storage.setPref("sidebarCollapsed", !prefs.sidebarCollapsed);
        syncSidebarState();
      });
    }

    // Clicking brand logo when collapsed expands the sidebar on desktop or navigates home
    var brandBtn = document.querySelector(".brand");
    if (brandBtn) {
      brandBtn.addEventListener("click", function (e) {
        var shell = document.getElementById("app-shell");
        if (shell && shell.classList.contains("sidebar-collapsed") && window.innerWidth >= 1024) {
          e.stopPropagation();
          WW.storage.setPref("sidebarCollapsed", false);
          syncSidebarState();
        }
      });
    }

    // Mobile drawer buttons
    var mobileMenuBtn = document.getElementById("mobile-menu-btn");
    var mobileCloseBtn = document.getElementById("sidebar-close-btn");
    var backdrop = document.getElementById("sidebar-backdrop");
    if (mobileMenuBtn) mobileMenuBtn.addEventListener("click", openMobileSidebar);
    if (mobileCloseBtn) mobileCloseBtn.addEventListener("click", closeMobileSidebar);
    if (backdrop) backdrop.addEventListener("click", closeMobileSidebar);

    // Handle browser hash changes
    window.addEventListener("hashchange", function () {
      var hashRoute = window.location.hash.replace("#", "").trim();
      if (ROUTES[hashRoute] && hashRoute !== currentRoute) {
        navigate(hashRoute);
      }
    });
  }

  function init() {
    WW.storage.setTheme(WW.storage.getTheme());
    WW.hydrateIcons(document);
    WW.ui.initModals();
    syncSidebarState();
    bindGlobalEvents();

    var initialHash = window.location.hash.replace("#", "").trim();
    navigate(ROUTES[initialHash] ? initialHash : "dashboard");
  }

  WW.refreshAllViews = refreshAllViews;
  WW.app = {
    init: init,
    navigate: navigate,
    syncSidebarState: syncSidebarState
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})((window.WordWise = window.WordWise || {}));
