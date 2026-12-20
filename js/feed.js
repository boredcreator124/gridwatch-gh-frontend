// Renders and manages the interactive community report feed.
(function () {
  let reports = [];

  const STATUS_CLASS = {
    "Power On": "status-power-on",
    "Outage": "status-outage",
    "Low Voltage / Fluctuating": "status-low-voltage"
  };

  // Formats a report timestamp for people while preserving the original value in the time element.
  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Time unavailable";
    return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  // Adds known and user-entered neighborhoods to the report form without trusting inserted markup.
  function fillAreaOptions() {
    const user = window.GridApi.getCurrentUser();
    const areas = Array.from(new Set(window.GridApi.areas.concat(
      reports.map(function (report) { return report.area; }),
      user ? [user.area] : []
    )));
    document.getElementById("known-areas").innerHTML = areas.map(function (area) {
      return '<option value="' + window.escapeText(area) + '"></option>';
    }).join("");
  }

  // Applies the search, status, and sort controls to the full report list.
  function getVisibleReports() {
    const areaSearch = document.getElementById("area-search").value.trim().toLowerCase();
    const status = document.getElementById("status-filter").value;
    const order = document.getElementById("sort-order").value;
    return reports.filter(function (report) {
      return report.area.toLowerCase().includes(areaSearch) && (!status || report.status === status);
    }).sort(function (left, right) {
      const difference = new Date(left.createdAt) - new Date(right.createdAt);
      return order === "oldest" ? difference : -difference;
    });
  }

  // Renders report details and the current user's upvote state.
  function renderReports() {
    const list = document.getElementById("report-list");
    const visibleReports = getVisibleReports();
    const user = window.GridApi.getCurrentUser();
    if (visibleReports.length === 0) {
      const emptyMessage = reports.length === 0
        ? "No reports yet. Be the first to share an update."
        : "No reports match these filters. Try another area or status.";
      list.innerHTML = '<div class="empty-state">' + emptyMessage + "</div>";
      return;
    }

    list.innerHTML = visibleReports.map(function (report) {
      const statusClass = STATUS_CLASS[report.status] || "status-outage";
      const confirmed = Boolean(user && report.confirmedByCurrentUser);
      const confirmationCount = Number(report.confirmations) || 0;
      const note = report.notes ? '<p class="report-notes">' + window.escapeText(report.notes) + "</p>" : "";
      const duration = report.duration ? '<span class="report-duration">' + window.escapeText(report.duration) + "</span>" : "";
      const verified = report.verified
        ? '<span class="verified" aria-label="Verified by an admin" title="Verified by an admin">&#10003;</span>'
        : "";
      return '<article class="report-card"><div class="report-copy">' +
        '<div class="report-meta"><h3>' + window.escapeText(report.area) + '</h3><span class="badge ' + statusClass + '">' +
        window.escapeText(report.status) + "</span></div>" + note +
        '<div class="report-subline">' + duration +
        '<time class="report-time" datetime="' + window.escapeText(report.createdAt) + '">' +
        window.escapeText(formatTime(report.createdAt)) + "</time></div></div>" +
        '<div class="report-actions">' + verified +
        '<button class="confirm-button" type="button" data-confirm="' + window.escapeText(report.id) + '"' +
        (confirmed ? " disabled" : "") + ">" + (confirmed ? "Confirmed" : "Confirm / Upvote") +
        " (" + confirmationCount + ")</button></div></article>";
    }).join("");
  }

  async function refreshReports() {
    const hours = Number(document.getElementById("recency-filter").value);
    const since = hours ? new Date(Date.now() - hours * 60 * 60 * 1000).toISOString() : "";
    reports = await window.GridApi.getReports({ since: since });
    fillAreaOptions();
    renderReports();
  }

  // Connects the post-report dialog, including the guest sign-in prompt.
  function setupReportForm() {
    const dialog = document.getElementById("report-dialog");
    const form = document.getElementById("report-form");
    const fields = document.getElementById("report-fields");
    const submit = document.getElementById("submit-report");
    const message = document.getElementById("report-message");
    function closeDialog() {
      if (dialog.open) dialog.close();
    }
    document.getElementById("open-report").addEventListener("click", function () {
      const signedIn = Boolean(window.GridApi.getCurrentUser());
      document.getElementById("report-login-note").hidden = signedIn;
      fields.hidden = !signedIn;
      submit.hidden = !signedIn;
      message.textContent = "";
      dialog.showModal();
    });
    document.getElementById("close-report").addEventListener("click", closeDialog);
    document.getElementById("cancel-report").addEventListener("click", closeDialog);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const details = Object.fromEntries(new FormData(form).entries());
      try {
        await window.GridApi.addReport(details);
        form.reset();
        message.textContent = "Your report was shared.";
        await refreshReports();
        window.setTimeout(closeDialog, 650);
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", async function () {
    try {
      await window.GridApi.restoreSession();
      await refreshReports();
    } catch (error) {
      const message = document.getElementById("feed-message");
      message.textContent = error.message;
      message.classList.add("error");
    }
    document.getElementById("filter-form").addEventListener("input", renderReports);
    document.getElementById("filter-form").addEventListener("change", function (event) {
      if (event.target.id === "recency-filter") {
        refreshReports().catch(function (error) {
          const message = document.getElementById("feed-message");
          message.textContent = error.message;
          message.classList.add("error");
        });
        return;
      }
      renderReports();
    });
    document.getElementById("clear-filters").addEventListener("click", function () {
      document.getElementById("filter-form").reset();
      refreshReports().catch(function (error) {
        const message = document.getElementById("feed-message");
        message.textContent = error.message;
        message.classList.add("error");
      });
    });
    document.getElementById("report-list").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-confirm]");
      if (!button) return;
      const user = window.GridApi.getCurrentUser();
      const message = document.getElementById("feed-message");
      if (!user) {
        message.innerHTML = 'Please <a href="./login.html">log in</a> to confirm a report.';
        return;
      }
      try {
        await window.GridApi.confirmReport(button.dataset.confirm);
        message.textContent = "Thanks for confirming this report.";
        await refreshReports();
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });
    setupReportForm();
  });
})();
