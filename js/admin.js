// Provides role-gated report moderation, metrics, and advisory publishing.
(function () {
  function formatTime(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  async function renderAdvisories() {
    const advisories = await window.GridApi.getAdvisories();
    const list = document.getElementById("advisory-list");
    list.innerHTML = advisories.length
      ? advisories.map(function (advisory) {
        const area = advisory.area ? window.escapeText(advisory.area) + ": " : "All areas: ";
        return "<li><strong>" + area + "</strong>" + window.escapeText(advisory.message) +
          '<div class="small-muted">' + window.escapeText(formatTime(advisory.createdAt)) + "</div></li>";
      }).join("")
      : "<li class=\"small-muted\">No advisories have been posted.</li>";
  }

  function renderReports() {
    const reports = window.GridApi.getReports();
    const verifiedCount = reports.filter(function (report) { return report.verified; }).length;
    const awaitingCount = reports.length - verifiedCount;
    document.getElementById("admin-metrics").innerHTML =
      '<article class="metric-card"><p>Total reports</p><strong>' + reports.length + "</strong></article>" +
      '<article class="metric-card"><p>Verified reports</p><strong>' + verifiedCount + "</strong></article>" +
      '<article class="metric-card"><p>Awaiting review</p><strong>' + awaitingCount + "</strong></article>";

    const target = document.getElementById("admin-reports");
    target.innerHTML = reports.length ? reports.map(function (report) {
      return '<article class="admin-report"><div><strong>' + window.escapeText(report.area) + " · " + window.escapeText(report.status) +
        '</strong><p>' + window.escapeText(report.notes || "No additional notes") + " · " + window.escapeText(formatTime(report.createdAt)) +
        " · " + (report.verified ? "Verified" : "Not verified") + '</p></div><div class="admin-actions">' +
        (report.verified ? "" : '<button class="button button-secondary" type="button" data-verify="' + window.escapeText(report.id) + '">Verify</button>') +
        '<button class="button button-secondary" type="button" data-delete="' + window.escapeText(report.id) + '">Delete</button></div></article>';
    }).join("") : '<div class="empty-state">There are no reports to moderate.</div>';
  }

  document.addEventListener("DOMContentLoaded", function () {
    const permitted = window.GridAuth.isAdmin();
    document.getElementById("admin-denied").hidden = permitted;
    document.getElementById("admin-content").hidden = !permitted;
    if (!permitted) return;

    renderReports();
    renderAdvisories();
    document.getElementById("admin-reports").addEventListener("click", async function (event) {
      const verifyButton = event.target.closest("[data-verify]");
      const deleteButton = event.target.closest("[data-delete]");
      if (verifyButton) await window.GridApi.verifyReport(verifyButton.dataset.verify);
      if (deleteButton) await window.GridApi.deleteReport(deleteButton.dataset.delete);
      if (verifyButton || deleteButton) renderReports();
    });
    document.getElementById("advisory-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const message = document.getElementById("advisory-message");
      try {
        await window.GridApi.addAdvisory({
          area: form.elements.area.value,
          message: form.elements.message.value
        });
        form.reset();
        message.textContent = "Advisory published.";
        await renderAdvisories();
      } catch (error) {
        message.textContent = error.message;
      }
    });
  });
})();
