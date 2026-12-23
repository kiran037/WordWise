/* ==========================================================================
   WordWise — Progress Tracking View
   Displays live statistics, SVG score trend chart, category mastery bars,
   and complete quiz history table derived strictly from Local Storage.
   ========================================================================== */

(function (WW) {
  "use strict";

  function buildScoreTrendSvg(history) {
    // Show chronological order of up to 10 most recent quizzes
    var recent = history.slice(0, 10).reverse();
    if (recent.length === 0) {
      return "";
    }

    var width = 520;
    var height = 210;
    var padLeft = 38;
    var padRight = 18;
    var padTop = 18;
    var padBottom = 34;
    var innerW = width - padLeft - padRight;
    var innerH = height - padTop - padBottom;

    var gridLines = "";
    var ticks = [0, 25, 50, 75, 100];
    for (var t = 0; t < ticks.length; t++) {
      var val = ticks[t];
      var y = padTop + innerH - (val / 100) * innerH;
      gridLines +=
        '<line x1="' + padLeft + '" y1="' + y + '" x2="' + (width - padRight) + '" y2="' + y + '" stroke="var(--border)" stroke-dasharray="3 3" stroke-width="1"/>' +
        '<text x="' + (padLeft - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="var(--text-muted)">' + val + "%</text>";
    }

    var points = [];
    for (var i = 0; i < recent.length; i++) {
      var pct = Math.round((recent[i].score / recent[i].total) * 100);
      var x = recent.length === 1
        ? padLeft + innerW / 2
        : padLeft + (i / (recent.length - 1)) * innerW;
      var py = padTop + innerH - (pct / 100) * innerH;
      points.push({ x: x, y: py, pct: pct, label: "#" + (history.length - recent.length + i + 1), score: recent[i].score + "/" + recent[i].total });
    }

    var polylinePoints = points.map(function (p) { return p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
    var areaPath = "";
    if (points.length > 1) {
      areaPath =
        "M " + points[0].x.toFixed(1) + " " + (padTop + innerH) +
        " L " + points.map(function (p) { return p.x.toFixed(1) + " " + p.y.toFixed(1); }).join(" L ") +
        " L " + points[points.length - 1].x.toFixed(1) + " " + (padTop + innerH) + " Z";
    }

    var dots = "";
    for (var p = 0; p < points.length; p++) {
      var pt = points[p];
      dots +=
        '<g>' +
          '<title>Quiz ' + pt.label + ": " + pt.score + " (" + pt.pct + "%)</title>" +
          '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="5" fill="var(--bg-elevated)" stroke="var(--primary)" stroke-width="2.5"/>' +
          '<text x="' + pt.x.toFixed(1) + '" y="' + (height - 10) + '" text-anchor="middle" font-size="11" fill="var(--text-muted)">' + pt.label + "</text>" +
          '<text x="' + pt.x.toFixed(1) + '" y="' + Math.max(12, pt.y - 11).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--text)">' + pt.pct + "%</text>" +
        "</g>";
    }

    return (
      '<svg class="chart-svg" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Quiz score trend chart">' +
        "<defs>" +
          '<linearGradient id="ww-chart-grad" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="var(--primary)" stop-opacity="0.22"/>' +
            '<stop offset="100%" stop-color="var(--primary)" stop-opacity="0.01"/>' +
          "</linearGradient>" +
        "</defs>" +
        gridLines +
        (areaPath ? '<path d="' + areaPath + '" fill="url(#ww-chart-grad)"/>' : "") +
        (points.length > 1 ? '<polyline points="' + polylinePoints + '" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' : "") +
        dots +
      "</svg>"
    );
  }

  function renderCategoryBars(learnedIds) {
    var learnedSet = {};
    for (var i = 0; i < learnedIds.length; i++) learnedSet[learnedIds[i]] = true;

    var esc = WW.ui.escapeHtml;
    var html = '<div class="category-bars">';
    for (var c = 0; c < WW.CATEGORIES.length; c++) {
      var cat = WW.CATEGORIES[c];
      var total = 0;
      var learned = 0;
      for (var w = 0; w < WW.WORDS.length; w++) {
        if (WW.WORDS[w].category === cat) {
          total += 1;
          if (learnedSet[WW.WORDS[w].id]) learned += 1;
        }
      }
      var pct = total > 0 ? Math.round((learned / total) * 100) : 0;
      html +=
        '<div class="cat-bar-row">' +
          '<div class="cat-bar-header">' +
            '<span class="cat-bar-name">' + esc(cat) + "</span>" +
            '<span class="cat-bar-count">' + learned + "/" + total + " (" + pct + "%)</span>" +
          "</div>" +
          '<div class="progress-track progress-track-sm">' +
            '<div class="progress-fill" style="width:' + pct + '%"></div>' +
          "</div>" +
        "</div>";
    }
    html += "</div>";
    return html;
  }

  function render() {
    var container = document.getElementById("view-progress");
    if (!container) return;

    var stats = WW.storage.getStats();
    var esc = WW.ui.escapeHtml;

    var chartHtml = stats.history.length > 0
      ? '<div class="chart-container">' + buildScoreTrendSvg(stats.history) + "</div>"
      : '<div class="empty-state" style="padding:36px 20px;">' +
          '<div class="empty-icon">' + WW.icon("bar-chart-3") + "</div>" +
          '<h3 class="empty-title">No quiz data yet</h3>' +
          '<p class="empty-desc">Your quiz score trend appears automatically after you complete your first vocabulary quiz.</p>' +
          '<button type="button" class="btn btn-primary btn-sm" data-nav="quiz">' + WW.icon("play") + "Take First Quiz</button>" +
        "</div>";

    var historyHtml = "";
    if (stats.history.length === 0) {
      historyHtml =
        '<div class="empty-state" style="padding:36px 20px;">' +
          '<div class="empty-icon">' + WW.icon("clock") + "</div>" +
          '<h3 class="empty-title">Quiz history is empty</h3>' +
          '<p class="empty-desc">Every completed quiz will be recorded here with its score, percentage, difficulty, and timestamp.</p>' +
        "</div>";
    } else {
      var rows = "";
      for (var i = 0; i < stats.history.length; i++) {
        var r = stats.history[i];
        var pct = Math.round((r.score / r.total) * 100);
        var cls = pct >= 80 ? "badge-easy" : pct >= 50 ? "badge-medium" : "badge-hard";
        rows +=
          "<tr>" +
            '<td class="tabular" style="font-weight:600;color:var(--text);">#' + (stats.history.length - i) + "</td>" +
            "<td>" + esc(WW.ui.formatDateTime(r.date)) + "</td>" +
            '<td><span class="badge badge-neutral">' + esc(r.difficulty) + "</span></td>" +
            '<td class="tabular" style="font-weight:600;color:var(--text);">' + r.score + "/" + r.total + "</td>" +
            '<td><span class="badge ' + cls + ' tabular">' + pct + "%</span></td>" +
          "</tr>";
      }

      historyHtml =
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            "<thead><tr>" +
              "<th>Attempt</th>" +
              "<th>Date &amp; Time</th>" +
              "<th>Difficulty</th>" +
              "<th>Score</th>" +
              "<th>Percentage</th>" +
            "</tr></thead>" +
            "<tbody>" + rows + "</tbody>" +
          "</table>" +
        "</div>";
    }

    container.innerHTML =
      '<div class="page-header">' +
        "<div>" +
          '<h2 class="page-title">Progress Tracking</h2>' +
          '<p class="page-subtitle">Real-time analytics calculated directly from your learned words, bookmarks, and completed quizzes.</p>' +
        "</div>" +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-nav="quiz">' + WW.icon("brain") + "Practice Quiz</button>" +
        "</div>" +
      "</div>" +

      '<div class="stats-grid">' +
        '<div class="card stat-card">' +
          '<div class="stat-top">' +
            '<span class="stat-label">Words Learned</span>' +
            '<span class="stat-icon is-green">' + WW.icon("check-circle") + "</span>" +
          "</div>" +
          "<div>" +
            '<div class="stat-value">' + stats.learnedCount + '<span style="font-size:1rem;color:var(--text-muted);font-weight:600;">/' + stats.totalWords + "</span></div>" +
            '<div class="stat-meta">' + stats.remainingCount + " words remaining (" + stats.masteryPct + "% complete)</div>" +
          "</div>" +
        "</div>" +

        '<div class="card stat-card">' +
          '<div class="stat-top">' +
            '<span class="stat-label">Bookmarked Words</span>' +
            '<span class="stat-icon is-amber">' + WW.icon("bookmark") + "</span>" +
          "</div>" +
          "<div>" +
            '<div class="stat-value">' + stats.bookmarkedCount + "</div>" +
            '<div class="stat-meta">Saved for focused revision</div>' +
          "</div>" +
        "</div>" +

        '<div class="card stat-card">' +
          '<div class="stat-top">' +
            '<span class="stat-label">Average Quiz Score</span>' +
            '<span class="stat-icon is-indigo">' + WW.icon("target") + "</span>" +
          "</div>" +
          "<div>" +
            '<div class="stat-value">' + (stats.quizzesCount > 0 ? stats.avgScore + "%" : "—") + "</div>" +
            '<div class="stat-meta">' + (stats.quizzesCount > 0 ? "Across " + stats.quizzesCount + (stats.quizzesCount === 1 ? " quiz" : " quizzes") : "No quizzes attempted yet") + "</div>" +
          "</div>" +
        "</div>" +

        '<div class="card stat-card">' +
          '<div class="stat-top">' +
            '<span class="stat-label">Highest Quiz Score</span>' +
            '<span class="stat-icon is-violet">' + WW.icon("trophy") + "</span>" +
          "</div>" +
          "<div>" +
            '<div class="stat-value">' + (stats.quizzesCount > 0 ? stats.highestScore + "%" : "—") + "</div>" +
            '<div class="stat-meta">' + (stats.quizzesCount > 0 ? "Personal best recorded" : "Set your first record") + "</div>" +
          "</div>" +
        "</div>" +
      "</div>" +

      '<div class="progress-charts-grid">' +
        '<div class="card card-pad">' +
          '<div class="card-header">' +
            "<div>" +
              '<h3 class="card-title">Quiz Score Trend</h3>' +
              '<p class="card-subtitle">Performance across your last 10 quiz attempts</p>' +
            "</div>" +
          "</div>" +
          chartHtml +
        "</div>" +

        '<div class="card card-pad">' +
          '<div class="card-header">' +
            "<div>" +
              '<h3 class="card-title">Mastery by Category</h3>' +
              '<p class="card-subtitle">Learned words in each vocabulary topic</p>' +
            "</div>" +
          "</div>" +
          renderCategoryBars(stats.learnedIds) +
        "</div>" +
      "</div>" +

      '<div class="card card-pad">' +
        '<div class="card-header">' +
          "<div>" +
            '<h3 class="card-title">Quiz History</h3>' +
            '<p class="card-subtitle">' +
              (stats.quizzesCount > 0
                ? stats.quizzesCount + (stats.quizzesCount === 1 ? " completed quiz recorded" : " completed quizzes recorded")
                : "Your completed attempts will appear here") +
            "</p>" +
          "</div>" +
          (stats.quizzesCount > 0
            ? '<button type="button" class="btn btn-danger-outline btn-sm" id="progress-clear-history-btn">' +
                WW.icon("trash-2") + "Clear History" +
              "</button>"
            : "") +
        "</div>" +
        historyHtml +
      "</div>";

    var clearHistBtn = document.getElementById("progress-clear-history-btn");
    if (clearHistBtn) {
      clearHistBtn.addEventListener("click", function () {
        WW.ui.openConfirm({
          title: "Clear quiz history?",
          message: "This will permanently remove all " + stats.quizzesCount + " recorded quiz attempts. Learned words and bookmarks will remain saved.",
          confirmLabel: "Clear History",
          onConfirm: function () {
            WW.storage.clearQuizHistory();
            WW.ui.toast("Quiz history cleared.", "info");
            if (WW.refreshAllViews) WW.refreshAllViews();
          }
        });
      });
    }
  }

  WW.progress = {
    render: render
  };
})((window.WordWise = window.WordWise || {}));
