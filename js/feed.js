// Renders and filters individual community reports on the feed page.
(function () {
  const STATUS_CLASS = {
    "Power On": "status-power-on",
    "Outage": "status-outage",
    "Low Voltage / Fluctuating": "status-low-voltage"
  };

  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Time unavailable";
    return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  function fillAreaDatalist() {
    const datalist = document.getElementById("known-areas");
    const reports = window.GridApi.getReports();
    const user = window.GridApi.getCurrentUser();
    const areas = Array.from(new Set(window.GridApi.areas.concat(
      reports.map(function (report) { return report.area; }),
      user ? [user.area] : []
    )));
    datalist.innerHTML = areas.map(function (area) {
      return '<option value="' + window.escapeText(area) + '"></option>';
    }).join("");
  }

  function getVisibleReports() {
    const areaSearch = document.getElementById("area-search").value.trim().toLowerCase();
    const status = document.getElementById("status-filter").value;
    const order = document.getElementById("sort-order").value;
    return window.GridApi.getReports().filter(function (report) {
      return report.area.toLowerCase().includes(areaSearch) && (!status || report.status === status);
    }).sort(function (left, right) {
      const difference = new Date(left.createdAt) - new Date(right.createdAt);
      return order === "oldest" ? difference : -difference;
    });
  }

  function renderReports() {
    const list = document.getElementById("report-list");
    const reports = getVisibleReports();
    const user = window.GridApi.getCurrentUser();
    if (reports.length === 0) {
      const allReports = window.GridApi.getReports();
      const emptyMessage = allReports.length === 0
        ? "No reports yet. Be the first to share an update."
        : "No reports match these filters. Try another area or status.";
      list.innerHTML = '<div class="empty-state">' + emptyMessage + "</div>";
      return;
    }

    list.innerHTML = reports.map(function (report) {
      const statusClass = STATUS_CLASS[report.status] || "status-outage";
      const confirmed = user && report.confirmations.includes(user.id);
      const note = report.notes ? '<p class="report-notes">' + window.escapeText(report.notes) + "</p>" : "";
      const duration = report.duration ? '<span>Duration: ' + window.escapeText(report.duration) + "</span>" : "";
      const verified = report.verified ? '<span class="badge verified">Verified</span>' : "";
      return '<article class="report-card">' +
        '<div class="report-topline"><div><h3>' + window.escapeText(report.area) + '</h3><span class="report-byline">Reported by ' + window.escapeText(report.userName) + "</span></div>" +
        '<div class="report-meta"><span class="badge ' + statusClass + '">' + window.escapeText(report.status) + "</span>" + verified + "</div></div>" +
        note + '<div class="report-bottomline">' + duration +
        '<time class="report-time" datetime="' + window.escapeText(report.createdAt) + '">' + window.escapeText(formatTime(report.createdAt)) + "</time>" +
        '<button class="confirm-button" type="button" data-confirm="' + window.escapeText(report.id) + '"' + (confirmed ? " disabled" : "") + ">" +
        (confirmed ? "Confirmed" : "Confirm / Upvote") + " (" + report.confirmations.length + ")</button></div></article>";
    }).join("");
  }

  function setupReportForm() {
    const dialog = document.getElementById("report-dialog");
    const form = document.getElementById("report-form");
    const message = document.getElementById("report-message");
    const openButton = document.getElementById("open-report");
    function closeDialog() {
      if (dialog.open) dialog.close();
    }
    openButton.addEventListener("click", function () {
      document.getElementById("report-login-note").hidden = Boolean(window.GridApi.getCurrentUser());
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
        renderReports();
        window.setTimeout(closeDialog, 650);
      } catch (error) {
        message.textContent = error.message;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    fillAreaDatalist();
    renderReports();
    document.getElementById("filter-form").addEventListener("input", renderReports);
    document.getElementById("filter-form").addEventListener("change", renderReports);
    document.getElementById("clear-filters").addEventListener("click", function () {
      document.getElementById("filter-form").reset();
      renderReports();
    });
    document.getElementById("report-list").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-confirm]");
      if (!button) return;
      const message = document.getElementById("feed-message");
      try {
        await window.GridApi.confirmReport(button.dataset.confirm);
        message.textContent = "Thanks for confirming this report.";
        renderReports();
      } catch (error) {
        message.textContent = error.message;
      }
    });
    setupReportForm();
  });
})();
