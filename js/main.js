(function () {
  var KEYS = { token: "gridwatch-auth-token", currentUser: "gridwatch-current-user" };
  var API = String(window.GRIDWATCH_API_URL || "http://127.0.0.1:3001/api").replace(/\/+$/, "");
  var AREAS = ["East Legon", "Madina", "Haatso", "Kumasi"];
  var sessionPromise;

  function $(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c];
    });
  }
  function msg(el, text, err) { if (el) { el.textContent = text || ""; el.classList.toggle("error", !!err); } }
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function storeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function getUser() { var s = storeGet(KEYS.currentUser); return s ? JSON.parse(s) : null; }
  function saveUser(user) { storeSet(KEYS.currentUser, JSON.stringify(user)); return user; }
  function clearSession() { storeDel(KEYS.token); storeDel(KEYS.currentUser); sessionPromise = Promise.resolve(null); }
  function setSession(data) {
    if (!data || !data.token || !data.user) throw new Error("Invalid sign-in response.");
    storeSet(KEYS.token, data.token); saveUser(data.user); sessionPromise = Promise.resolve(data.user); return data.user;
  }

  async function api(path, options) {
    options = options || {};
    var headers = { Accept: "application/json" };
    var token = storeGet(KEYS.token);
    if (token) headers.Authorization = "Bearer " + token;
    if (options.body) headers["Content-Type"] = "application/json";
    var res;
    try { res = await fetch(API + path, { method: options.method || "GET", headers: headers, body: options.body, credentials: "include" }); }
    catch (e) { throw new Error("Cannot reach the GRIDWATCH backend. Start it and check the API URL."); }
    var data; try { data = await res.json(); } catch (e) { throw new Error("Backend returned an invalid response."); }
    if (!res.ok) { var err = new Error(data.error || "Request failed."); err.status = res.status; throw err; }
    return data;
  }

  async function restoreSession(force) {
    if (force || !sessionPromise) {
      sessionPromise = (async function () {
        try { return saveUser((await api("/auth/me")).user); }
        catch (e) { if (e.status === 401) { clearSession(); return null; } throw e; }
      })();
    }
    return sessionPromise;
  }

  function formatTime(value) { var d = new Date(value); return isNaN(d.getTime()) ? "Time unavailable" : d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }); }
  function fillAreas(select, items, showLabels) {
    if (!select) return;
    select.innerHTML = items.map(function (a) { var s = esc(a); return '<option value="' + s + '">' + (showLabels ? s : "") + "</option>"; }).join("");
  }

  async function setupNav() {
    var user = null; try { user = await restoreSession(); } catch (e) {}
    var adminLink = document.querySelector(".admin-link");
    var authLink = document.querySelector(".auth-link");
    if (adminLink) adminLink.hidden = !(user && user.role === "admin");
    if (authLink && user) {
      authLink.textContent = "Log Out"; authLink.href = "./index.html";
      authLink.addEventListener("click", async function (e) {
        e.preventDefault(); try { await api("/auth/logout", { method: "POST" }); } catch (err) {} clearSession(); window.location.href = "./index.html";
      });
    }
    var menuBtn = document.querySelector(".menu-toggle"), menu = document.querySelector(".nav-links");
    if (menuBtn && menu) menuBtn.addEventListener("click", function () { menuBtn.setAttribute("aria-expanded", String(menu.classList.toggle("is-open"))); });
  }
  async function initLogin() {
    var form = $("login-form"), message = $("login-message");
    form.addEventListener("submit", async function (e) {
      e.preventDefault(); msg(message, "");
      try {
        var data = await api("/auth/login", { method: "POST", body: JSON.stringify({ username: form.elements.identifier.value, password: form.elements.password.value }) });
        var user = setSession(data);
        window.location.href = user.role === "admin" ? "./admin.html" : "./profile.html";
      } catch (err) {
        msg(message, err.status === 401 ? "Username or password is incorrect. If you don't have an account, create one below." : err.message, true);
      }
    });
  }

  async function initRegister() {
    fillAreas($("known-areas"), AREAS);
    var form = $("register-form"), message = $("register-message");
    form.addEventListener("submit", async function (e) {
      e.preventDefault(); msg(message, "");
      try {
        var data = await api("/auth/register", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form).entries())) });
        setSession(data); window.location.href = "./profile.html";
      } catch (err) { msg(message, err.message, true); }
    });
  }

  async function initProfile() {
    var form = $("profile-form"), message = $("profile-message"), logoutBtn = $("logout-button");
    var user = null; try { user = await restoreSession(); } catch (e) { msg(message, e.message, true); }
    if (!user) { $("profile-login-prompt").hidden = false; }
    else {
      form.hidden = false; logoutBtn.hidden = false;
      ["username","name","email","area"].forEach(function (f) { form.elements[f].value = user[f] || ""; });
      form.elements.backup.value = user.backup || "None";
    }
    fillAreas($("known-areas"), AREAS);
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      try {
        var data = await api("/users/me", { method: "PUT", body: JSON.stringify({ name: form.elements.name.value, area: form.elements.area.value, backup: form.elements.backup.value }) });
        saveUser(data.user); sessionPromise = Promise.resolve(data.user); msg(message, "Profile updated.");
      } catch (err) { msg(message, err.message, true); }
    });
    logoutBtn.addEventListener("click", async function () { try { await api("/auth/logout", { method: "POST" }); } catch (e) {} clearSession(); window.location.href = "./index.html"; });

    async function loadSavedTips() {
      var target = $("saved-tips");
      var empty = '<div class="empty-state">No saved tips yet. Browse <a href="./tips.html">community tips</a> to bookmark one.</div>';
      if (!getUser()) { target.innerHTML = empty; return; }
      var tips = await api("/tips?bookmarked=true");
      if (!tips.length) { target.innerHTML = empty; return; }
      target.innerHTML = tips.map(function (tip) {
        return '<article class="tip-card"><span class="tip-category">' + esc(tip.category) + '</span><h3>' + esc(tip.title) + '</h3><p>' + esc(tip.body) +
          '</p><button class="confirm-button" type="button" data-unsave="' + esc(tip.id) + '">Remove bookmark</button></article>';
      }).join("");
    }
    $("saved-tips").addEventListener("click", async function (e) {
      var btn = e.target.closest("[data-unsave]"); if (!btn) return;
      try { await api("/tips/" + encodeURIComponent(btn.dataset.unsave) + "/bookmark", { method: "POST" }); await loadSavedTips(); }
      catch (err) { msg(message, err.message, true); }
    });
    try { await loadSavedTips(); } catch (e) { msg(message, e.message, true); }
  }
  function renderReportCards(target, reports, user) {
    var STATUS_CLASS = { "Power On":"status-power-on", "Outage":"status-outage", "Low Voltage / Fluctuating":"status-low-voltage" };
    if (!reports.length) { target.innerHTML = '<div class="empty-state">No reports to show.</div>'; return; }
    target.innerHTML = reports.map(function (r) {
      var confirmed = !!(user && r.confirmedByCurrentUser);
      return '<article class="report-card"><div class="report-copy">' +
        '<div class="report-meta"><h3>' + esc(r.area) + '</h3><span class="badge ' + (STATUS_CLASS[r.status] || "status-outage") + '">' + esc(r.status) + '</span></div>' +
        (r.notes ? '<p class="report-notes">' + esc(r.notes) + '</p>' : '') +
        '<div class="report-subline">' + (r.duration ? '<span class="report-duration">' + esc(r.duration) + '</span>' : '') +
        '<time class="report-time" datetime="' + esc(r.createdAt) + '">' + esc(formatTime(r.createdAt)) + '</time></div></div>' +
        '<div class="report-actions">' + (r.verified ? '<span class="verified" title="Verified by an admin">&#10003;</span>' : '') +
        '<button class="confirm-button" type="button" data-confirm="' + esc(r.id) + '"' + (confirmed ? " disabled" : "") + '>' +
        (confirmed ? "Confirmed" : "Confirm / Upvote") + ' (' + (Number(r.confirmations) || 0) + ')</button></div></article>';
    }).join("");
  }

  async function initFeed() {
    var reports = [];
    function visible() {
      var area = $("area-search").value.trim().toLowerCase(), status = $("status-filter").value, order = $("sort-order").value;
      return reports.filter(function (r) { return r.area.toLowerCase().indexOf(area) !== -1 && (!status || r.status === status); })
        .sort(function (a,b) { var d = new Date(a.createdAt) - new Date(b.createdAt); return order === "oldest" ? d : -d; });
    }
    function render() {
      var items = visible(), list = $("report-list");
      if (!items.length) { list.innerHTML = '<div class="empty-state">' + (reports.length ? "No reports match these filters. Try another area or status." : "No reports yet. Be the first to share an update.") + '</div>'; return; }
      renderReportCards(list, items, getUser());
    }
    async function refresh() {
      var hours = Number($("recency-filter").value);
      var q = hours ? "?since=" + encodeURIComponent(new Date(Date.now() - hours * 3600000).toISOString()) : "";
      reports = await api("/reports" + q);
      fillAreas($("known-areas"), Array.from(new Set(AREAS.concat(reports.map(function (r) { return r.area; }), getUser() ? [getUser().area] : []))));
      render();
    }
    try { await restoreSession(); await refresh(); } catch (e) { msg($("feed-message"), e.message, true); }

    $("filter-form").addEventListener("input", render);
    $("filter-form").addEventListener("change", function (e) { if (e.target.id === "recency-filter") refresh().catch(function (err) { msg($("feed-message"), err.message, true); }); else render(); });
    $("clear-filters").addEventListener("click", function () { $("filter-form").reset(); refresh().catch(function (err) { msg($("feed-message"), err.message, true); }); });
    $("report-list").addEventListener("click", async function (e) {
      var btn = e.target.closest("[data-confirm]"); if (!btn) return;
      if (!getUser()) { $("feed-message").innerHTML = 'Please <a href="./login.html">log in</a> to confirm a report.'; return; }
      try { await api("/reports/" + encodeURIComponent(btn.dataset.confirm) + "/confirm", { method: "POST" }); msg($("feed-message"), "Thanks for confirming this report."); await refresh(); }
      catch (err) { msg($("feed-message"), err.message, true); }
    });

    var dialog = $("report-dialog"), form = $("report-form");
    function closeDialog() { if (dialog.open) dialog.close(); }
    $("open-report").addEventListener("click", function () { var signedIn = !!getUser(); $("report-login-note").hidden = signedIn; $("report-fields").hidden = !signedIn; $("submit-report").hidden = !signedIn; msg($("report-message"), ""); dialog.showModal(); });
    $("close-report").addEventListener("click", closeDialog);
    $("cancel-report").addEventListener("click", closeDialog);
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      try { await api("/reports", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form).entries())) }); form.reset(); msg($("report-message"), "Your report was shared."); await refresh(); setTimeout(closeDialog, 650); }
      catch (err) { msg($("report-message"), err.message, true); }
    });
  }

  async function loadAdvisories() {
    var target = $("advisory-strip"); if (!target) return;
    try {
      var items = (await api("/advisories")).slice(0, 3);
      if (!items.length) { target.hidden = true; return; }
      target.hidden = false;
      target.innerHTML = '<h2 class="advisory-strip-title">Community advisories</h2>' + items.map(function (a) {
        return '<div class="advisory-item"><strong>' + esc(a.area || "All areas") + ':</strong> ' + esc(a.message) + '</div>';
      }).join("");
    } catch (e) { target.hidden = false; target.innerHTML = '<p class="form-message error">' + esc(e.message) + '</p>'; }
  }
  async function initSummary() {
    var select = $("summary-area"), cards = $("summary-cards");
    async function render() {
      var area = select.value, s = await api("/areas/" + encodeURIComponent(area) + "/summary");
      function card(icon, label, value, detail) {
        return '<article class="summary-card"><span class="summary-icon" aria-hidden="true">' + icon + '</span><div class="summary-copy"><p>' + esc(label) +
          '</p><div class="summary-value">' + esc(value) + '</div><div class="summary-detail">' + esc(detail) + '</div></div></article>';
      }
      cards.innerHTML = [
        card("!", "Recent reports (24h)", s.reportsLast24Hours, "In " + area),
        card("!", "Active outages / fluctuations", s.activeOutagesAndFluctuations, "Needs attention"),
        card("i", "Dominant / latest status", s.latestStatus || "No data", s.mostCommonStatus ? "Most reported: " + s.mostCommonStatus : "Latest report will appear here")
      ].join("");
    }
    try {
      await restoreSession();
      var reports = await api("/reports"), user = getUser();
      var areas = Array.from(new Set(AREAS.concat(reports.map(function (r) { return r.area; }), user ? [user.area] : [])));
      fillAreas(select, areas, true);
      select.value = areas.indexOf(user && user.area ? user.area : "Haatso") !== -1 ? (user && user.area ? user.area : "Haatso") : "Haatso";
      await render();
    } catch (e) { cards.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>'; }
    select.addEventListener("change", function () { render().catch(function (e) { cards.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>'; }); });
  }

  async function initTips() {
    var list = $("tips-list");
    async function load() {
      try {
        var q = [], category = $("tip-category").value, search = $("tip-search").value.trim();
        if (category) q.push("category=" + encodeURIComponent(category));
        if (search) q.push("search=" + encodeURIComponent(search));
        var tips = await api("/tips" + (q.length ? "?" + q.join("&") : ""));
        var user = getUser();
        if (!tips.length) { list.innerHTML = '<div class="empty-state">No tips match your filters.</div>'; return; }
        list.innerHTML = tips.map(function (tip) {
          var action = user ? '<button class="confirm-button" type="button" data-save="' + esc(tip.id) + '">' + (tip.bookmarked ? "Remove bookmark" : "Bookmark tip") + '</button>'
            : '<a class="confirm-button" href="./login.html">Log in to bookmark</a>';
          return '<article class="tip-card"><span class="tip-category">' + esc(tip.category) + '</span><h2>' + esc(tip.title) + '</h2><p>' + esc(tip.body) + '</p>' + action + '</article>';
        }).join("");
      } catch (e) { list.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>'; }
    }
    try { await restoreSession(); } catch (e) { list.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>'; return; }
    await load();
    $("tip-category").addEventListener("change", load);
    $("tip-search").addEventListener("input", load);
    list.addEventListener("click", async function (e) {
      var btn = e.target.closest("[data-save]"); if (!btn) return;
      try { await api("/tips/" + encodeURIComponent(btn.dataset.save) + "/bookmark", { method: "POST" }); await load(); }
      catch (err) { list.innerHTML = '<div class="empty-state">' + esc(err.message) + '</div>'; }
    });
  }
  async function initAdmin() {
    var denied = $("admin-denied"), content = $("admin-content"), msgEl = $("advisory-message");
    var user = null; try { user = await restoreSession(); } catch (e) { denied.textContent = e.message; denied.hidden = false; return; }
    if (!user || user.role !== "admin") { denied.hidden = false; return; }
    content.hidden = false;

    async function loadReports() {
      var data = await Promise.all([api("/reports"), api("/admin/metrics")]);
      var reports = data[0], metrics = data[1];
      $("admin-metrics").innerHTML =
        '<article class="metric-card"><p>Total reports</p><strong>' + metrics.totalReports + '</strong></article>' +
        '<article class="metric-card"><p>Active outage areas</p><strong>' + metrics.activeOutageAreas + '</strong></article>' +
        '<article class="metric-card"><p>Registered users</p><strong>' + metrics.registeredUsers + '</strong></article>';
      $("admin-reports").innerHTML = reports.length ? reports.map(function (r) {
        var verify = r.verified ? '' : '<button class="button button-secondary" type="button" data-verify="' + esc(r.id) + '">Verify</button>';
        return '<tr><td><strong>' + esc(r.area) + '</strong></td><td>' + esc(r.status) + '</td><td>' + esc(r.notes || "No additional notes") + '<br>' + esc(r.verified ? "Verified" : "Needs review") +
          '</td><td>' + esc(formatTime(r.createdAt)) + '</td><td><div class="admin-actions">' + verify +
          '<button class="button button-secondary" type="button" data-delete-report="' + esc(r.id) + '">Delete</button></div></td></tr>';
      }).join("") : '<tr><td colspan="5">There are no reports to moderate.</td></tr>';
    }

    async function loadAdvisoryList() {
      var advisories = await api("/advisories");
      $("advisory-list").innerHTML = advisories.length ? advisories.map(function (a) {
        return '<li><strong>' + esc(a.area ? a.area + ": " : "All areas: ") + '</strong>' + esc(a.message) +
          '<div class="small-muted">' + esc(formatTime(a.createdAt)) + '</div><div class="advisory-actions">' +
          '<button class="confirm-button" type="button" data-edit-advisory="' + esc(a.id) + '">Edit</button> ' +
          '<button class="confirm-button" type="button" data-delete-advisory="' + esc(a.id) + '">Delete</button></div></li>';
      }).join("") : '<li class="small-muted">No advisories have been posted.</li>';
    }

    function resetAdvisoryForm() {
      var form = $("advisory-form"); form.reset(); form.elements.id.value = "";
      $("advisory-form-heading").textContent = "Add an advisory"; $("advisory-submit").textContent = "Publish advisory"; $("cancel-advisory-edit").hidden = true;
    }

    try { await Promise.all([loadReports(), loadAdvisoryList()]); } catch (e) { msg(msgEl, e.message, true); }

    $("admin-reports").addEventListener("click", async function (e) {
      var btn = e.target.closest("[data-verify], [data-delete-report]"); if (!btn) return;
      try {
        if (btn.dataset.verify) await api("/reports/" + encodeURIComponent(btn.dataset.verify) + "/verify", { method: "PUT" });
        else await api("/reports/" + encodeURIComponent(btn.dataset.deleteReport), { method: "DELETE" });
        await loadReports();
      } catch (err) { msg(msgEl, err.message, true); }
    });

    $("advisory-list").addEventListener("click", async function (e) {
      var edit = e.target.closest("[data-edit-advisory]"), del = e.target.closest("[data-delete-advisory]");
      try {
        if (edit) {
          var selected = (await api("/advisories")).find(function (a) { return String(a.id) === String(edit.dataset.editAdvisory); });
          if (!selected) throw new Error("Advisory could not be found.");
          var form = $("advisory-form"); form.elements.id.value = selected.id; form.elements.area.value = selected.area || ""; form.elements.message.value = selected.message;
          $("advisory-form-heading").textContent = "Edit advisory"; $("advisory-submit").textContent = "Save changes"; $("cancel-advisory-edit").hidden = false;
        } else if (del) { await api("/advisories/" + encodeURIComponent(del.dataset.deleteAdvisory), { method: "DELETE" }); await loadAdvisoryList(); }
      } catch (err) { msg(msgEl, err.message, true); }
    });

    $("cancel-advisory-edit").addEventListener("click", resetAdvisoryForm);
    $("advisory-form").addEventListener("submit", async function (e) {
      e.preventDefault(); var form = e.currentTarget; msg(msgEl, "");
      try {
        var payload = JSON.stringify({ area: form.elements.area.value, message: form.elements.message.value });
        if (form.elements.id.value) { await api("/advisories/" + encodeURIComponent(form.elements.id.value), { method: "PUT", body: payload }); msg(msgEl, "Advisory updated."); }
        else { await api("/advisories", { method: "POST", body: payload }); msg(msgEl, "Advisory published."); }
        resetAdvisoryForm(); await loadAdvisoryList();
      } catch (err) { msg(msgEl, err.message, true); }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    setupNav();
    if ($("filter-form")) { initFeed(); loadAdvisories(); }
    if ($("summary-area")) initSummary();
    if ($("tips-list")) initTips();
    if ($("profile-form")) initProfile();
    if ($("login-form")) initLogin();
    if ($("register-form")) initRegister();
    if ($("admin-content")) initAdmin();
  });
})();
