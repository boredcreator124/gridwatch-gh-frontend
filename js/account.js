(function () {
  const { byId, setMessage, fillAreaOptions, savedTipsEmptyState, restoreSession, logoutAndRedirect, formatTime } = window.GridUI;

  async function renderAdminReports() {
    const [reports, metrics] = await Promise.all([
      window.GridApi.getReports(),
      window.GridApi.getAdminMetrics()
    ]);
    byId("admin-metrics").innerHTML =
      '<article class="metric-card"><p>Total reports</p><strong>' +
      metrics.totalReports + "</strong></article>" +
      '<article class="metric-card"><p>Active outage areas</p><strong>' +
      metrics.activeOutageAreas + "</strong></article>" +
      '<article class="metric-card"><p>Registered users</p><strong>' +
      metrics.registeredUsers + "</strong></article>";
    byId("admin-reports").innerHTML = reports.length
      ? reports.map(function (report) {
        const status = report.verified ? "Verified" : "Needs review";
        const verify = report.verified ? "" :
          '<button class="button button-secondary" type="button" data-verify="' +
          window.escapeText(report.id) + '">Verify</button>';
        return "<tr><td><strong>" + window.escapeText(report.area) + "</strong></td><td>" +
          window.escapeText(report.status) + "</td><td>" +
          window.escapeText(report.notes || "No additional notes") + "<br>" +
          window.escapeText(status) + "</td><td>" +
          window.escapeText(formatTime(report.createdAt)) +
          '</td><td><div class="admin-actions">' + verify +
          '<button class="button button-secondary" type="button" data-delete-report="' +
          window.escapeText(report.id) + '">Delete</button></div></td></tr>';
      }).join("")
      : '<tr><td colspan="5">There are no reports to moderate.</td></tr>';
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
      setMessage(byId("advisory-message"), error.message, true);
    }

    byId("admin-reports").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-verify], [data-delete-report]");
      if (!button) return;
      const message = byId("advisory-message");
      try {
        if (button.dataset.verify) {
          await window.GridApi.verifyReport(button.dataset.verify);
        } else {
          await window.GridApi.deleteReport(button.dataset.deleteReport);
        }
        await renderAdminReports();
      } catch (error) {
        setMessage(message, error.message, true);
      }
    });

    byId("advisory-list").addEventListener("click", async function (event) {
      const edit = event.target.closest("[data-edit-advisory]");
      const remove = event.target.closest("[data-delete-advisory]");
      const message = byId("advisory-message");
      try {
        if (edit) {
          const advisories = await window.GridApi.getAdvisories();
          const selected = advisories.find(function (item) {
            return item.id === edit.dataset.editAdvisory;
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
        } else if (remove) {
          await window.GridApi.deleteAdvisory(remove.dataset.deleteAdvisory);
          await renderAdvisories();
        }
      } catch (error) {
        setMessage(message, error.message, true);
      }
    });

    byId("cancel-advisory-edit").addEventListener("click", resetAdvisoryForm);
    byId("advisory-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const message = byId("advisory-message");
      setMessage(message, "");
      try {
        const details = {
          area: form.elements.area.value,
          message: form.elements.message.value
        };
        if (form.elements.id.value) {
          await window.GridApi.updateAdvisory(form.elements.id.value, details);
          setMessage(message, "Advisory updated.");
        } else {
          await window.GridApi.addAdvisory(details);
          setMessage(message, "Advisory published.");
        }
        resetAdvisoryForm();
        await renderAdvisories();
      } catch (error) {
        setMessage(message, error.message, true);
      }
    });
  }

  async function renderSavedTips() {
    const target = byId("saved-tips");
    const user = window.GridApi.getCurrentUser();
    const saved = user ? await window.GridApi.getTips({ bookmarked: true }) : [];
    if (!saved.length) {
      target.innerHTML = savedTipsEmptyState();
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
    let user;
    try {
      user = await restoreSession();
    } catch (error) {
      setMessage(message, error.message, true);
    }

    if (!user) {
      byId("profile-login-prompt").hidden = false;
    } else {
      form.hidden = false;
      logoutButton.hidden = false;
      ["username", "name", "email", "area"].forEach(function (field) {
        form.elements[field].value = user[field] || "";
      });
      form.elements.backup.value = user.backup;
    }
    fillAreaOptions(byId("known-areas"), window.GridApi.areas);

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      try {
        await window.GridApi.updateProfile({
          name: form.elements.name.value,
          area: form.elements.area.value,
          backup: form.elements.backup.value
        });
        setMessage(message, "Profile updated.");
        window.setTimeout(function () { window.location.reload(); }, 500);
      } catch (error) {
        setMessage(message, error.message, true);
      }
    });
    logoutButton.addEventListener("click", logoutAndRedirect);
    byId("saved-tips").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-unsave]");
      if (!button) return;
      try {
        await window.GridApi.toggleSavedTip(button.dataset.unsave);
        await renderSavedTips();
      } catch (error) {
        setMessage(message, error.message, true);
      }
    });
    try {
      await renderSavedTips();
    } catch (error) {
      setMessage(message, error.message, true);
    }
  }

  function setupAuthForm(page, submit, onSuccess, getErrorMessage) {
    const form = byId(page + "-form");
    const message = byId(page + "-message");
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      setMessage(message, "");
      try {
        onSuccess(await submit(form));
      } catch (error) {
        setMessage(message, getErrorMessage ? getErrorMessage(error) : error.message, true);
      }
    });
  }

  function initLogin() {
    setupAuthForm("login", async function (form) {
      const user = await window.GridApi.signIn(form.elements.identifier.value, form.elements.password.value);
      window.GridUI.resetSession(user);
      return user;
    }, function (user) {
      window.location.href = user.role === "admin" ? "./admin.html" : "./profile.html";
    }, function (error) {
      return error.status === 401
        ? "Username or password is incorrect. If you don't have an account, create one below."
        : error.message;
    });
  }

  function initRegister() {
    fillAreaOptions(byId("known-areas"), window.GridApi.areas);
    setupAuthForm("register", async function (form) {
      const user = await window.GridApi.createAccount(Object.fromEntries(new FormData(form).entries()));
      window.GridUI.resetSession(user);
      return user;
    }, function () {
      window.location.href = "./profile.html";
    });
  }

  window.GridAccount = {
    initAdmin: initAdmin,
    initProfile: initProfile,
    initLogin: initLogin,
    initRegister: initRegister
  };
})();
