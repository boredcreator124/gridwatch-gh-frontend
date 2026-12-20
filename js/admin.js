// Provides role-gated report moderation and advisory management.
(function () {
  // Formats an ISO timestamp for the moderation and advisory lists.
  function formatTime(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  // Renders summary metrics and the report moderation table.
  async function renderReports() {
    const results = await Promise.all([
      window.GridApi.getReports(),
      window.GridApi.getAdminMetrics()
    ]);
    const reports = results[0];
    const metrics = results[1];
    document.getElementById("admin-metrics").innerHTML =
      '<article class="metric-card"><p>Total reports</p><strong>' + metrics.totalReports + "</strong></article>" +
      '<article class="metric-card"><p>Active outage areas</p><strong>' + metrics.activeOutageAreas + "</strong></article>" +
      '<article class="metric-card"><p>Registered users</p><strong>' + metrics.registeredUsers + "</strong></article>";
    const target = document.getElementById("admin-reports");
    target.innerHTML = reports.length ? reports.map(function (report) {
      const verified = report.verified ? "Verified" : "Needs review";
      const verifyButton = report.verified ? "" :
        '<button class="button button-secondary" type="button" data-verify="' + window.escapeText(report.id) + '">Verify</button>';
      return "<tr><td><strong>" + window.escapeText(report.area) + "</strong></td><td>" +
        window.escapeText(report.status) + "</td><td>" + window.escapeText(report.notes || "No additional notes") +
        "<br>" + window.escapeText(verified) + "</td><td>" + window.escapeText(formatTime(report.createdAt)) +
        '</td><td><div class="admin-actions">' + verifyButton +
        '<button class="button button-secondary" type="button" data-delete-report="' + window.escapeText(report.id) + '">Delete</button></div></td></tr>';
    }).join("") : '<tr><td colspan="5">There are no reports to moderate.</td></tr>';
  }

  // Renders the saved advisory messages and their edit/delete actions.
  async function renderAdvisories() {
    const advisories = await window.GridApi.getAdvisories();
    const list = document.getElementById("advisory-list");
    list.innerHTML = advisories.length ? advisories.map(function (advisory) {
      const area = advisory.area ? window.escapeText(advisory.area) + ": " : "All areas: ";
      return "<li><strong>" + area + "</strong>" + window.escapeText(advisory.message) +
        '<div class="small-muted">' + window.escapeText(formatTime(advisory.createdAt)) + '</div><div class="advisory-actions">' +
        '<button class="confirm-button" type="button" data-edit-advisory="' + window.escapeText(advisory.id) + '">Edit</button>' +
        '<button class="confirm-button" type="button" data-delete-advisory="' + window.escapeText(advisory.id) + '">Delete</button></div></li>';
    }).join("") : '<li class="small-muted">No advisories have been posted.</li>';
  }

  // Clears the advisory form and returns it to create mode.
  function resetAdvisoryForm() {
    const form = document.getElementById("advisory-form");
    form.reset();
    form.elements.id.value = "";
    document.getElementById("advisory-form-heading").textContent = "Add an advisory";
    document.getElementById("advisory-submit").textContent = "Publish advisory";
    document.getElementById("cancel-advisory-edit").hidden = true;
  }

  document.addEventListener("DOMContentLoaded", async function () {
    const denied = document.getElementById("admin-denied");
    try {
      await window.GridApi.restoreSession();
    } catch (error) {
      denied.textContent = error.message;
      denied.hidden = false;
      return;
    }
    if (!window.GridAuth.isAdmin()) {
      denied.hidden = false;
      return;
    }
    document.getElementById("admin-content").hidden = false;
    try {
      await Promise.all([renderReports(), renderAdvisories()]);
    } catch (error) {
      const message = document.getElementById("advisory-message");
      message.textContent = error.message;
      message.classList.add("error");
    }

    document.getElementById("admin-reports").addEventListener("click", async function (event) {
      const verifyButton = event.target.closest("[data-verify]");
      const deleteButton = event.target.closest("[data-delete-report]");
      const message = document.getElementById("advisory-message");
      try {
        if (verifyButton) await window.GridApi.verifyReport(verifyButton.dataset.verify);
        if (deleteButton) await window.GridApi.deleteReport(deleteButton.dataset.deleteReport);
        if (verifyButton || deleteButton) await renderReports();
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });

    document.getElementById("advisory-list").addEventListener("click", async function (event) {
      const editButton = event.target.closest("[data-edit-advisory]");
      const deleteButton = event.target.closest("[data-delete-advisory]");
      const message = document.getElementById("advisory-message");
      try {
        if (editButton) {
          const advisories = await window.GridApi.getAdvisories();
          const selected = advisories.find(function (item) { return item.id === editButton.dataset.editAdvisory; });
          if (!selected) throw new Error("Advisory could not be found.");
          const form = document.getElementById("advisory-form");
          form.elements.id.value = selected.id;
          form.elements.area.value = selected.area;
          form.elements.message.value = selected.message;
          document.getElementById("advisory-form-heading").textContent = "Edit advisory";
          document.getElementById("advisory-submit").textContent = "Save changes";
          document.getElementById("cancel-advisory-edit").hidden = false;
          form.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (deleteButton) {
          await window.GridApi.deleteAdvisory(deleteButton.dataset.deleteAdvisory);
          await renderAdvisories();
        }
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });

    document.getElementById("cancel-advisory-edit").addEventListener("click", resetAdvisoryForm);
    document.getElementById("advisory-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const message = document.getElementById("advisory-message");
      message.textContent = "";
      try {
        const details = { area: form.elements.area.value, message: form.elements.message.value };
        if (form.elements.id.value) {
          await window.GridApi.updateAdvisory(form.elements.id.value, details);
          message.textContent = "Advisory updated.";
        } else {
          await window.GridApi.addAdvisory(details);
          message.textContent = "Advisory published.";
        }
        resetAdvisoryForm();
        await renderAdvisories();
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });
  });
})();
