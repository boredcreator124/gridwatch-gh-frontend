(function () {
  const STATUS_CLASS = {
    "Power On": "status-power-on",
    "Outage": "status-outage",
    "Low Voltage / Fluctuating": "status-low-voltage"
  };
  let sessionPromise;

  function byId(id) {
    return document.getElementById(id);
  }

  function restoreSession() {
    if (!sessionPromise) sessionPromise = window.GridApi.restoreSession();
    return sessionPromise;
  }

  function formatTime(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Time unavailable"
      : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  function updateActiveNavigation() {
    const currentPath = window.location.pathname.endsWith("/")
      ? window.location.pathname + "index.html"
      : window.location.pathname;
    const currentHash = window.location.hash;

    document.querySelectorAll(".nav-links a").forEach(function (link) {
      const destination = new URL(link.href, window.location.href);
      const isActive = destination.pathname === currentPath &&
        destination.hash === currentHash;

      link.classList.toggle("active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", currentHash ? "location" : "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  async function updateNavigation() {
    let user;
    try {
      user = await restoreSession();
    } catch (error) {
      console.warn(error.message);
    }

    const adminLink = document.querySelector(".admin-link");
    const authLink = document.querySelector(".auth-link");
    if (adminLink) adminLink.hidden = !user || user.role !== "admin";
    if (authLink && user) {
      authLink.textContent = "Log Out";
      authLink.href = "./index.html";
      authLink.addEventListener("click", async function (event) {
        event.preventDefault();
        try {
          await window.GridAuth.logout();
        } finally {
          window.location.href = "./index.html";
        }
      });
    }

    const menuButton = document.querySelector(".menu-toggle");
    const menu = document.querySelector(".nav-links");
    if (menuButton && menu) {
      menuButton.addEventListener("click", function () {
        const isOpen = menu.classList.toggle("is-open");
        menuButton.setAttribute("aria-expanded", String(isOpen));
      });
    }
    updateActiveNavigation();
  }

  function fillReportAreas(reports) {
    const user = window.GridApi.getCurrentUser();
    const areas = Array.from(new Set(window.GridApi.areas.concat(
      reports.map(function (report) { return report.area; }),
      user ? [user.area] : []
    )));
    byId("known-areas").innerHTML = areas.map(function (area) {
      return '<option value="' + window.escapeText(area) + '"></option>';
    }).join("");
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
        (confirmed ? "Confirmed" : "Confirm / Upvote") + " (" + confirmationCount +
        ")</button></div></article>";
    }).join("");
  }

  async function refreshReports(reports) {
    const hours = Number(byId("recency-filter").value);
    const since = hours
      ? new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
      : "";
    const latestReports = await window.GridApi.getReports({ since: since });
    reports.length = 0;
    latestReports.forEach(function (report) { reports.push(report); });
    fillReportAreas(latestReports);
    renderReports(reports);
  }

  function showFeedError(error) {
    const message = byId("feed-message");
    message.textContent = error.message;
    message.classList.add("error");
  }

  function setupReportForm() {
    const dialog = byId("report-dialog");
    const form = byId("report-form");
    const fields = byId("report-fields");
    const submit = byId("submit-report");
    const message = byId("report-message");
    function closeDialog() {
      if (dialog.open) dialog.close();
    }

    byId("open-report").addEventListener("click", function () {
      const signedIn = Boolean(window.GridApi.getCurrentUser());
      byId("report-login-note").hidden = signedIn;
      fields.hidden = !signedIn;
      submit.hidden = !signedIn;
      message.textContent = "";
      message.classList.remove("error");
      dialog.showModal();
    });
    byId("close-report").addEventListener("click", closeDialog);
    byId("cancel-report").addEventListener("click", closeDialog);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const details = Object.fromEntries(new FormData(form).entries());
      try {
        await window.GridApi.addReport(details);
        form.reset();
        message.textContent = "Your report was shared.";
        message.classList.remove("error");
        await refreshReports();
        window.setTimeout(closeDialog, 650);
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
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
      const user = window.GridApi.getCurrentUser();
      if (!user) {
        byId("feed-message").innerHTML =
          'Please <a href="./login.html">log in</a> to confirm a report.';
        return;
      }
      try {
        await window.GridApi.confirmReport(button.dataset.confirm);
        byId("feed-message").textContent = "Thanks for confirming this report.";
        await refreshReports(reports);
      } catch (error) {
        showFeedError(error);
      }
    });
    setupReportForm();
  }

  async function loadAdvisories() {
    const target = byId("advisory-strip");
    if (!target) return;
    try {
      const advisories = await window.GridApi.getAdvisories();
      const recent = advisories.slice(0, 3);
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

  async function renderAdminReports() {
    const results = await Promise.all([
      window.GridApi.getReports(),
      window.GridApi.getAdminMetrics()
    ]);
    const reports = results[0];
    const metrics = results[1];
    byId("admin-metrics").innerHTML =
      '<article class="metric-card"><p>Total reports</p><strong>' +
      metrics.totalReports + "</strong></article>" +
      '<article class="metric-card"><p>Active outage areas</p><strong>' +
      metrics.activeOutageAreas + "</strong></article>" +
      '<article class="metric-card"><p>Registered users</p><strong>' +
      metrics.registeredUsers + "</strong></article>";
    const target = byId("admin-reports");
    target.innerHTML = reports.length ? reports.map(function (report) {
      const status = report.verified ? "Verified" : "Needs review";
      const verifyButton = report.verified ? "" :
        '<button class="button button-secondary" type="button" data-verify="' +
        window.escapeText(report.id) + '">Verify</button>';
      return "<tr><td><strong>" + window.escapeText(report.area) + "</strong></td><td>" +
        window.escapeText(report.status) + "</td><td>" +
        window.escapeText(report.notes || "No additional notes") + "<br>" +
        window.escapeText(status) + "</td><td>" +
        window.escapeText(formatTime(report.createdAt)) +
        '</td><td><div class="admin-actions">' + verifyButton +
        '<button class="button button-secondary" type="button" data-delete-report="' +
        window.escapeText(report.id) + '">Delete</button></div></td></tr>';
    }).join("") : '<tr><td colspan="5">There are no reports to moderate.</td></tr>';
  }

  async function renderAdvisories() {
    const advisories = await window.GridApi.getAdvisories();
    byId("advisory-list").innerHTML = advisories.length
      ? advisories.map(function (advisory) {
        const area = advisory.area
          ? window.escapeText(advisory.area) + ": "
          : "All areas: ";
        return "<li><strong>" + area + "</strong>" +
          window.escapeText(advisory.message) +
          '<div class="small-muted">' + window.escapeText(formatTime(advisory.createdAt)) +
          '</div><div class="advisory-actions">' +
          '<button class="confirm-button" type="button" data-edit-advisory="' +
          window.escapeText(advisory.id) + '">Edit</button>' +
          '<button class="confirm-button" type="button" data-delete-advisory="' +
          window.escapeText(advisory.id) + '">Delete</button></div></li>';
      }).join("")
      : '<li class="small-muted">No advisories have been posted.</li>';
  }

  function resetAdvisoryForm() {
    const form = byId("advisory-form");
    form.reset();
    form.elements.id.value = "";
    byId("advisory-form-heading").textContent = "Add an advisory";
    byId("advisory-submit").textContent = "Publish advisory";
    byId("cancel-advisory-edit").hidden = true;
  }

  async function initAdmin() {
    const denied = byId("admin-denied");
    try {
      await restoreSession();
    } catch (error) {
      denied.textContent = error.message;
      denied.hidden = false;
      return;
    }
    if (!window.GridAuth.isAdmin()) {
      denied.hidden = false;
      return;
    }
    byId("admin-content").hidden = false;
    try {
      await Promise.all([renderAdminReports(), renderAdvisories()]);
    } catch (error) {
      const message = byId("advisory-message");
      message.textContent = error.message;
      message.classList.add("error");
    }

    byId("admin-reports").addEventListener("click", async function (event) {
      const verifyButton = event.target.closest("[data-verify]");
      const deleteButton = event.target.closest("[data-delete-report]");
      const message = byId("advisory-message");
      try {
        if (verifyButton) await window.GridApi.verifyReport(verifyButton.dataset.verify);
        if (deleteButton) await window.GridApi.deleteReport(deleteButton.dataset.deleteReport);
        if (verifyButton || deleteButton) await renderAdminReports();
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });

    byId("advisory-list").addEventListener("click", async function (event) {
      const editButton = event.target.closest("[data-edit-advisory]");
      const deleteButton = event.target.closest("[data-delete-advisory]");
      const message = byId("advisory-message");
      try {
        if (editButton) {
          const advisories = await window.GridApi.getAdvisories();
          const selected = advisories.find(function (item) {
            return item.id === editButton.dataset.editAdvisory;
          });
          if (!selected) throw new Error("Advisory could not be found.");
          const form = byId("advisory-form");
          form.elements.id.value = selected.id;
          form.elements.area.value = selected.area;
          form.elements.message.value = selected.message;
          byId("advisory-form-heading").textContent = "Edit advisory";
          byId("advisory-submit").textContent = "Save changes";
          byId("cancel-advisory-edit").hidden = false;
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

    byId("cancel-advisory-edit").addEventListener("click", resetAdvisoryForm);
    byId("advisory-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const message = byId("advisory-message");
      message.textContent = "";
      try {
        const details = {
          area: form.elements.area.value,
          message: form.elements.message.value
        };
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
  }

  async function fillSummaryAreas() {
    const select = byId("summary-area");
    const reports = await window.GridApi.getReports();
    const user = window.GridApi.getCurrentUser();
    const areas = Array.from(new Set(window.GridApi.areas.concat(
      reports.map(function (report) { return report.area; }),
      user ? [user.area] : []
    )));
    select.innerHTML = areas.map(function (area) {
      return '<option value="' + window.escapeText(area) + '">' +
        window.escapeText(area) + "</option>";
    }).join("");
    const preferredArea = user ? user.area : "Haatso";
    select.value = areas.includes(preferredArea) ? preferredArea : "Haatso";
  }

  async function renderSummary() {
    const area = byId("summary-area").value;
    const summary = await window.GridApi.getAreaSummary(area);
    const latestStatus = summary.latestStatus || "No data";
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
      card("ϟ", "Dominant / latest status", latestStatus, detail)
    ].join("");
  }

  async function initSummary() {
    const cards = byId("summary-cards");
    try {
      await restoreSession();
      await fillSummaryAreas();
      await renderSummary();
    } catch (error) {
      cards.innerHTML = '<div class="empty-state">' +
        window.escapeText(error.message) + "</div>";
    }
    byId("summary-area").addEventListener("change", function () {
      renderSummary().catch(function (error) {
        cards.innerHTML = '<div class="empty-state">' +
          window.escapeText(error.message) + "</div>";
      });
    });
  }

  async function loadTips() {
    const category = byId("tip-category").value;
    const search = byId("tip-search").value.trim();
    try {
      const tips = await window.GridApi.getTips({ category: category, search: search });
      const user = window.GridApi.getCurrentUser();
      const list = byId("tips-list");
      if (tips.length === 0) {
        list.innerHTML = '<div class="empty-state">No tips match your filters.</div>';
        return;
      }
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
      byId("tips-list").innerHTML = '<div class="empty-state">' +
        window.escapeText(error.message) + "</div>";
    }
  }

  async function initTips() {
    try {
      await restoreSession();
    } catch (error) {
      byId("tips-list").innerHTML = '<div class="empty-state">' +
        window.escapeText(error.message) + "</div>";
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
        byId("tips-list").innerHTML = '<div class="empty-state">' +
          window.escapeText(error.message) + "</div>";
      }
    });
  }

  async function renderSavedTips() {
    const target = byId("saved-tips");
    const user = window.GridApi.getCurrentUser();
    if (!user) {
      target.innerHTML = '<div class="empty-state">No saved tips yet. Browse ' +
        '<a href="./tips.html">community tips</a> to bookmark one.</div>';
      return;
    }
    const saved = await window.GridApi.getTips({ bookmarked: true });
    if (saved.length === 0) {
      target.innerHTML = '<div class="empty-state">No saved tips yet. Browse ' +
        '<a href="./tips.html">community tips</a> to bookmark one.</div>';
      return;
    }
    target.innerHTML = saved.map(function (tip) {
      return '<article class="tip-card"><span class="tip-category">' +
        window.escapeText(tip.category) + '</span><h3>' +
        window.escapeText(tip.title) + '</h3><p>' +
        window.escapeText(tip.body) +
        '</p><button class="confirm-button" type="button" data-unsave="' +
        window.escapeText(tip.id) + '">Remove bookmark</button></article>';
    }).join("");
  }

  async function initProfile() {
    const form = byId("profile-form");
    const message = byId("profile-message");
    const logoutButton = byId("logout-button");
    let user = null;
    try {
      user = await restoreSession();
    } catch (error) {
      message.textContent = error.message;
      message.classList.add("error");
    }
    if (!user) {
      byId("profile-login-prompt").hidden = false;
    } else {
      form.hidden = false;
      logoutButton.hidden = false;
      form.elements.username.value = user.username || "";
      form.elements.name.value = user.name;
      form.elements.email.value = user.email;
      form.elements.area.value = user.area;
      form.elements.backup.value = user.backup;
    }
    byId("known-areas").innerHTML = window.GridApi.areas.map(function (area) {
      return '<option value="' + window.escapeText(area) + '"></option>';
    }).join("");
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      try {
        await window.GridApi.updateProfile({
          name: form.elements.name.value,
          area: form.elements.area.value,
          backup: form.elements.backup.value
        });
        message.textContent = "Profile updated.";
        window.setTimeout(function () { window.location.reload(); }, 500);
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });
    logoutButton.addEventListener("click", async function () {
      try {
        await window.GridAuth.logout();
      } finally {
        window.location.href = "./index.html";
      }
    });
    byId("saved-tips").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-unsave]");
      if (!button) return;
      try {
        await window.GridApi.toggleSavedTip(button.dataset.unsave);
        await renderSavedTips();
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });
    try {
      await renderSavedTips();
    } catch (error) {
      message.textContent = error.message;
      message.classList.add("error");
    }
  }

  function initLogin() {
    const form = byId("login-form");
    const message = byId("login-message");
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      message.textContent = "";
      message.classList.remove("error");
      try {
        const user = await window.GridApi.signIn(
          form.elements.identifier.value,
          form.elements.password.value
        );
        window.location.href = user.role === "admin"
          ? "./admin.html"
          : "./profile.html";
      } catch (error) {
        message.textContent = error.status === 401
          ? "Username or password is incorrect. If you don't have an account, create one below."
          : error.message;
        message.classList.add("error");
      }
    });
  }

  function initRegister() {
    const form = byId("register-form");
    const message = byId("register-message");
    byId("known-areas").innerHTML = window.GridApi.areas.map(function (area) {
      return '<option value="' + window.escapeText(area) + '"></option>';
    }).join("");
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      message.textContent = "";
      message.classList.remove("error");
      const details = Object.fromEntries(new FormData(form).entries());
      try {
        await window.GridApi.createAccount(details);
        window.location.href = "./profile.html";
      } catch (error) {
        message.textContent = error.message;
        message.classList.add("error");
      }
    });
  }

  window.GridAuth = {
    currentUser: function () { return window.GridApi.getCurrentUser(); },
    isAdmin: function () {
      const user = window.GridApi.getCurrentUser();
      return Boolean(user && user.role === "admin");
    },
    logout: function () { return window.GridApi.signOut(); }
  };

  document.addEventListener("DOMContentLoaded", function () {
    updateNavigation();
    if (byId("filter-form")) {
      initFeed();
      loadAdvisories();
    }
    if (byId("admin-content")) initAdmin();
    if (byId("summary-area")) initSummary();
    if (byId("tips-list")) initTips();
    if (byId("profile-form")) initProfile();
    if (byId("login-form")) initLogin();
    if (byId("register-form")) initRegister();
  });
})();
