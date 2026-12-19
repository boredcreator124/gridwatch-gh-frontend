// Summarizes reports from one selected neighborhood without filtering the feed.
(function () {
  function summaryCard(icon, label, value, detail) {
    return '<article class="summary-card">' +
      '<span class="summary-icon" aria-hidden="true">' + icon + '</span>' +
      '<div class="summary-copy"><p>' + window.escapeText(label) + '</p>' +
      '<div class="summary-value">' + window.escapeText(value) + '</div>' +
      '<div class="summary-detail">' + window.escapeText(detail) + "</div></div></article>";
  }

  function fillAreaOptions() {
    const select = document.getElementById("summary-area");
    const reports = window.GridApi.getReports();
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

  function renderSummary() {
    const area = document.getElementById("summary-area").value;
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const recentReports = window.GridApi.getReports().filter(function (report) {
      return report.area.toLowerCase() === area.toLowerCase() &&
        new Date(report.createdAt).getTime() >= cutoff;
    });
    const activeCount = recentReports.filter(function (report) {
      return report.status === "Outage" || report.status === "Low Voltage / Fluctuating";
    }).length;
    const latestReport = recentReports.slice().sort(function (left, right) {
      return new Date(right.createdAt) - new Date(left.createdAt);
    })[0];
    const statusCounts = {};

    recentReports.forEach(function (report) {
      statusCounts[report.status] = (statusCounts[report.status] || 0) + 1;
    });

    const dominantStatus = Object.keys(statusCounts).sort(function (left, right) {
      return statusCounts[right] - statusCounts[left];
    })[0];
    const latestStatus = latestReport ? latestReport.status : "No data";
    const dominantDetail = dominantStatus
      ? "Most reported: " + dominantStatus
      : "Latest report will appear here";

    document.getElementById("summary-cards").innerHTML = [
      summaryCard("▦", "Recent reports (24h)", recentReports.length, "In " + area),
      summaryCard("◷", "Active outages / fluctuations", activeCount, "Needs attention"),
      summaryCard("ϟ", "Dominant / latest status", latestStatus, dominantDetail)
    ].join("");
  }

  document.addEventListener("DOMContentLoaded", function () {
    fillAreaOptions();
    renderSummary();
    document.getElementById("summary-area").addEventListener("change", renderSummary);
  });
})();
