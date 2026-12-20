// Summarizes reports from one selected neighborhood without filtering the feed.
(function () {
  function summaryCard(icon, label, value, detail) {
    return '<article class="summary-card">' +
      '<span class="summary-icon" aria-hidden="true">' + icon + '</span>' +
      '<div class="summary-copy"><p>' + window.escapeText(label) + '</p>' +
      '<div class="summary-value">' + window.escapeText(value) + '</div>' +
      '<div class="summary-detail">' + window.escapeText(detail) + "</div></div></article>";
  }

  async function fillAreaOptions() {
    const select = document.getElementById("summary-area");
    const reports = await window.GridApi.getReports();
    const user = window.GridApi.getCurrentUser();
    const areas = Array.from(new Set(window.GridApi.areas.concat(
      reports.map(function (report) { return report.area; }),
      user ? [user.area] : []
    )));

    select.innerHTML = areas.map(function (area) {
      return '<option value="' + window.escapeText(area) + '">' + window.escapeText(area) + "</option>";
    }).join("");

    const preferredArea = user ? user.area : "Haatso";
    select.value = areas.includes(preferredArea) ? preferredArea : "Haatso";
  }

  async function renderSummary() {
    const area = document.getElementById("summary-area").value;
    const summary = await window.GridApi.getAreaSummary(area);
    const latestStatus = summary.latestStatus || "No data";
    const dominantDetail = summary.mostCommonStatus
      ? "Most reported: " + summary.mostCommonStatus
      : "Latest report will appear here";

    document.getElementById("summary-cards").innerHTML = [
      summaryCard("▦", "Recent reports (24h)", summary.reportsLast24Hours, "In " + area),
      summaryCard("◷", "Active outages / fluctuations", summary.activeOutagesAndFluctuations, "Needs attention"),
      summaryCard("ϟ", "Dominant / latest status", latestStatus, dominantDetail)
    ].join("");
  }

  document.addEventListener("DOMContentLoaded", function () {
    const cards = document.getElementById("summary-cards");
    window.GridApi.restoreSession()
      .then(fillAreaOptions)
      .then(renderSummary)
      .catch(function (error) {
        cards.innerHTML = '<div class="empty-state">' + window.escapeText(error.message) + "</div>";
      });
    document.getElementById("summary-area").addEventListener("change", function () {
      renderSummary().catch(function (error) {
        cards.innerHTML = '<div class="empty-state">' + window.escapeText(error.message) + "</div>";
      });
    });
  });
})();
