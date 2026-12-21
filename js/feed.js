(function () {
  const { byId, setMessage, showEmptyState, fillAreaOptions, restoreSession, formatTime } = window.GridUI;
  const STATUS_CLASS = {
    "Power On": "status-power-on",
    "Outage": "status-outage",
    "Low Voltage / Fluctuating": "status-low-voltage"
  };

  function fillReportAreas(reports) {
    const user = window.GridApi.getCurrentUser();
    const areas = new Set(window.GridApi.areas.concat(
      reports.map(function (report) { return report.area; }),
      user ? [user.area] : []
    ));
    fillAreaOptions(byId("known-areas"), Array.from(areas));
  }

  function getVisibleReports(reports) {
    const areaSearch = byId("area-search").value.trim().toLowerCase();
    const status = byId("status-filter").value;
    const order = byId("sort-order").value;
    return reports.filter(function (report) {
      return report.area.toLowerCase().includes(areaSearch) &&
        (!status || report.status === status);
    }).sort(function (left, right) {
      const difference = new Date(left.createdAt) - new Date(right.createdAt);
      return order === "oldest" ? difference : -difference;
    });
  }

  function renderReports(reports) {
    const list = byId("report-list");
    const visibleReports = getVisibleReports(reports);
    const user = window.GridApi.getCurrentUser();
    if (!visibleReports.length) {
      const message = reports.length
        ? "No reports match these filters. Try another area or status."
        : "No reports yet. Be the first to share an update.";
      showEmptyState(list, message);
      return;
    }

    list.innerHTML = visibleReports.map(function (report) {
      const statusClass = STATUS_CLASS[report.status] || "status-outage";
      const confirmed = Boolean(user && report.confirmedByCurrentUser);
      const count = Number(report.confirmations) || 0;
      const note = report.notes
        ? '<p class="report-notes">' + window.escapeText(report.notes) + "</p>"
        : "";
      const duration = report.duration
        ? '<span class="report-duration">' + window.escapeText(report.duration) + "</span>"
        : "";
      const verified = report.verified
        ? '<span class="verified" aria-label="Verified by an admin" title="Verified by an admin">&#10003;</span>'
        : "";
      return '<article class="report-card"><div class="report-copy">' +
        '<div class="report-meta"><h3>' + window.escapeText(report.area) +
        '</h3><span class="badge ' + statusClass + '">' +
        window.escapeText(report.status) + "</span></div>" + note +
        '<div class="report-subline">' + duration +
        '<time class="report-time" datetime="' + window.escapeText(report.createdAt) + '">' +
        window.escapeText(formatTime(report.createdAt)) + "</time></div></div>" +
        '<div class="report-actions">' + verified +
        '<button class="confirm-button" type="button" data-confirm="' +
        window.escapeText(report.id) + '"' + (confirmed ? " disabled" : "") + ">" +
        (confirmed ? "Confirmed" : "Confirm / Upvote") + " (" + count +
        ")</button></div></article>";
    }).join("");
  }

  async function refreshReports(reports) {
    const hours = Number(byId("recency-filter").value);
    const since = hours
      ? new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
      : "";
    const latest = await window.GridApi.getReports({ since: since });
    reports.splice(0, reports.length, ...latest);
    fillReportAreas(latest);
    renderReports(reports);
  }

  function showFeedError(error) {
    setMessage(byId("feed-message"), error.message, true);
  }

  function setupReportForm(reports) {
    const dialog = byId("report-dialog");
    const form = byId("report-form");
    const fields = byId("report-fields");
    const submit = byId("submit-report");
    const message = byId("report-message");
    const close = function () {
      if (dialog.open) dialog.close();
    };

    byId("open-report").addEventListener("click", function () {
      const signedIn = Boolean(window.GridApi.getCurrentUser());
      byId("report-login-note").hidden = signedIn;
      fields.hidden = !signedIn;
      submit.hidden = !signedIn;
      setMessage(message, "");
      dialog.showModal();
    });
    byId("close-report").addEventListener("click", close);
    byId("cancel-report").addEventListener("click", close);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      try {
        await window.GridApi.addReport(Object.fromEntries(new FormData(form).entries()));
        form.reset();
        setMessage(message, "Your report was shared.");
        await refreshReports(reports);
        window.setTimeout(close, 650);
      } catch (error) {
        setMessage(message, error.message, true);
      }
    });
  }

  async function initFeed() {
    const reports = [];
    try {
      await restoreSession();
      await refreshReports(reports);
    } catch (error) {
      showFeedError(error);
    }

    byId("filter-form").addEventListener("input", function () {
      renderReports(reports);
    });
    byId("filter-form").addEventListener("change", function (event) {
      if (event.target.id === "recency-filter") {
        refreshReports(reports).catch(showFeedError);
      } else {
        renderReports(reports);
      }
    });
    byId("clear-filters").addEventListener("click", function () {
      byId("filter-form").reset();
      refreshReports(reports).catch(showFeedError);
    });
    byId("report-list").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-confirm]");
      if (!button) return;
      if (!window.GridApi.getCurrentUser()) {
        byId("feed-message").innerHTML =
          'Please <a href="./login.html">log in</a> to confirm a report.';
        return;
      }
      try {
        await window.GridApi.confirmReport(button.dataset.confirm);
        setMessage(byId("feed-message"), "Thanks for confirming this report.");
        await refreshReports(reports);
      } catch (error) {
        showFeedError(error);
      }
    });
    setupReportForm(reports);
  }

  async function loadAdvisories() {
    const target = byId("advisory-strip");
    if (!target) return;
    try {
      const recent = (await window.GridApi.getAdvisories()).slice(0, 3);
      if (!recent.length) {
        target.hidden = true;
        return;
      }
      target.hidden = false;
      target.innerHTML = '<h2 class="advisory-strip-title">Community advisories</h2>' +
        recent.map(function (advisory) {
          const area = advisory.area ? window.escapeText(advisory.area) : "All areas";
          return '<div class="advisory-item"><strong>' + area + ":</strong> " +
            window.escapeText(advisory.message) + "</div>";
        }).join("");
    } catch (error) {
      target.hidden = false;
      target.innerHTML = '<p class="form-message error">' +
        window.escapeText(error.message) + "</p>";
    }
  }

  async function fillSummaryAreas() {
    const select = byId("summary-area");
    const reports = await window.GridApi.getReports();
    const user = window.GridApi.getCurrentUser();
    const areas = Array.from(new Set(window.GridApi.areas.concat(
      reports.map(function (report) { return report.area; }),
      user ? [user.area] : []
    )));
    fillAreaOptions(select, areas, true);
    const preferred = user ? user.area : "Haatso";
    select.value = areas.includes(preferred) ? preferred : "Haatso";
  }

  async function renderSummary() {
    const area = byId("summary-area").value;
    const summary = await window.GridApi.getAreaSummary(area);
    const detail = summary.mostCommonStatus
      ? "Most reported: " + summary.mostCommonStatus
      : "Latest report will appear here";
    function card(icon, label, value, description) {
      return '<article class="summary-card">' +
        '<span class="summary-icon" aria-hidden="true">' + icon + "</span>" +
        '<div class="summary-copy"><p>' + window.escapeText(label) + "</p>" +
        '<div class="summary-value">' + window.escapeText(value) + "</div>" +
        '<div class="summary-detail">' + window.escapeText(description) +
        "</div></div></article>";
    }
    byId("summary-cards").innerHTML = [
      card("▦", "Recent reports (24h)", summary.reportsLast24Hours, "In " + area),
      card("◷", "Active outages / fluctuations",
        summary.activeOutagesAndFluctuations, "Needs attention"),
      card("ϟ", "Dominant / latest status", summary.latestStatus || "No data", detail)
    ].join("");
  }

  async function initSummary() {
    const cards = byId("summary-cards");
    try {
      await restoreSession();
      await fillSummaryAreas();
      await renderSummary();
    } catch (error) {
      showEmptyState(cards, error.message);
    }
    byId("summary-area").addEventListener("change", function () {
      renderSummary().catch(function (error) { showEmptyState(cards, error.message); });
    });
  }

  async function loadTips() {
    try {
      const tips = await window.GridApi.getTips({
        category: byId("tip-category").value,
        search: byId("tip-search").value.trim()
      });
      const user = window.GridApi.getCurrentUser();
      const list = byId("tips-list");
      if (!tips.length) return showEmptyState(list, "No tips match your filters.");
      list.innerHTML = tips.map(function (tip) {
        const action = user
          ? '<button class="confirm-button" type="button" data-save="' +
            window.escapeText(tip.id) + '">' +
            (tip.bookmarked ? "Remove bookmark" : "Bookmark tip") + "</button>"
          : '<a class="confirm-button" href="./login.html">Log in to bookmark</a>';
        return '<article class="tip-card"><span class="tip-category">' +
          window.escapeText(tip.category) + "</span><h2>" +
          window.escapeText(tip.title) + "</h2><p>" +
          window.escapeText(tip.body) + "</p>" + action + "</article>";
      }).join("");
    } catch (error) {
      showEmptyState(byId("tips-list"), error.message);
    }
  }

  async function initTips() {
    try {
      await restoreSession();
    } catch (error) {
      showEmptyState(byId("tips-list"), error.message);
      return;
    }
    await loadTips();
    byId("tip-category").addEventListener("change", loadTips);
    byId("tip-search").addEventListener("input", loadTips);
    byId("tips-list").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-save]");
      if (!button) return;
      try {
        await window.GridApi.toggleSavedTip(button.dataset.save);
        await loadTips();
      } catch (error) {
        showEmptyState(byId("tips-list"), error.message);
      }
    });
  }

  window.GridFeed = {
    initFeed: initFeed,
    loadAdvisories: loadAdvisories,
    initSummary: initSummary,
    initTips: initTips
  };
})();
