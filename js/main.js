var API_URL = window.GRIDWATCH_API_URL || "http://127.0.0.1:3001/api";

function getToken() {
  return localStorage.getItem("token");
}

function getCurrentUser() {
  var user = localStorage.getItem("currentUser");
  if (user) {
    return JSON.parse(user);
  }
  return null;
}

function saveSession(data) {
  localStorage.setItem("token", data.token);
  localStorage.setItem("currentUser", JSON.stringify(data.user));
}

function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("currentUser");
}

function showMessage(id, text, isError) {
  var el = document.getElementById(id);
  if (el) {
    el.textContent = text;
    el.classList.toggle("error", Boolean(isError));
  }
}

function showAuthMessage(id) {
  var message = sessionStorage.getItem("auth-message");
  if (message) {
    sessionStorage.removeItem("auth-message");
    showMessage(id, message);
  }
}

function safeText(text) {
  if (text === null || text === undefined) {
    return "";
  }
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function apiRequest(path, method, body) {
  var options = {
    method: method || "GET",
    headers: {}
  };

  if (body) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  var token = getToken();
  if (token) {
    options.headers["Authorization"] = "Bearer " + token;
  }

  var response = await fetch(API_URL + path, options);
  var data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong");
  }

  return data;
}

async function loadCurrentUser() {
  var token = getToken();
  if (!token) {
    clearSession();
    return null;
  }

  try {
    var data = await apiRequest("/auth/me", "GET");
    localStorage.setItem("currentUser", JSON.stringify(data.user));
    return data.user;
  } catch (error) {
    clearSession();
    return null;
  }
}

function setupNav() {
  var user = getCurrentUser();
  var adminLink = document.querySelector(".admin-link");
  var authLink = document.querySelector(".auth-link");

  if (adminLink) {
    if (user && user.role === "admin") {
      adminLink.hidden = false;
    } else {
      adminLink.hidden = true;
    }
  }

  if (authLink) {
    if (user) {
      authLink.textContent = "Log Out";
      authLink.href = "#";
      authLink.onclick = async function (event) {
        event.preventDefault();
        try {
          await apiRequest("/auth/logout", "POST");
        } catch (error) {
        }
        clearSession();
        window.location.href = "./index.html";
      };
    } else {
      authLink.textContent = "Log In";
      authLink.href = "./login.html";
    }
  }

  var menuButton = document.querySelector(".menu-toggle");
  var navLinks = document.querySelector(".nav-links");
  if (menuButton && navLinks) {
    menuButton.onclick = function () {
      if (navLinks.classList.contains("is-open")) {
        navLinks.classList.remove("is-open");
        menuButton.setAttribute("aria-expanded", "false");
      } else {
        navLinks.classList.add("is-open");
        menuButton.setAttribute("aria-expanded", "true");
      }
    };
  }
}
async function setupLoginPage() {
  var form = document.getElementById("login-form");
  if (!form) {
    return;
  }

  form.onsubmit = async function (event) {
    event.preventDefault();
    showMessage("login-message", "");

    var identifier = document.getElementById("login-identifier").value;
    var password = document.getElementById("login-password").value;

    try {
      var data = await apiRequest("/auth/login", "POST", {
        username: identifier,
        password: password
      });

      saveSession(data);
      sessionStorage.setItem("auth-message", "Login successful.");

      if (data.user.role === "admin") {
        window.location.href = "./admin.html";
      } else {
        window.location.href = "./profile.html";
      }
    } catch (error) {
      if (error.message.indexOf("incorrect") !== -1) {
        showMessage("login-message", "Username/email or password is incorrect.", true);
      } else {
        showMessage("login-message", error.message, true);
      }
    }
  };
}

function setupPasswordResetRequestPage() {
  var form = document.getElementById("password-reset-request-form");
  if (!form) {
    return;
  }

  form.onsubmit = async function (event) {
    event.preventDefault();
    showMessage("password-reset-request-message", "");

    try {
      var result = await apiRequest("/auth/password-reset-requests", "POST", {
        email: form.elements.email.value
      });
      form.reset();
      showMessage("password-reset-request-message", result.message);
    } catch (error) {
      showMessage("password-reset-request-message", error.message, true);
    }
  };
}

function setupPasswordResetPage() {
  var form = document.getElementById("password-reset-form");
  if (!form) {
    return;
  }

  form.onsubmit = async function (event) {
    event.preventDefault();
    showMessage("password-reset-message", "");

    if (form.elements.newPassword.value !== form.elements.confirmPassword.value) {
      showMessage("password-reset-message", "The new passwords do not match.", true);
      return;
    }

    try {
      var result = await apiRequest("/auth/password-reset", "POST", {
        email: form.elements.email.value,
        token: form.elements.token.value,
        newPassword: form.elements.newPassword.value
      });
      form.reset();
      showMessage("password-reset-message", result.message);
    } catch (error) {
      showMessage("password-reset-message", error.message, true);
    }
  };
}

async function setupRegisterPage() {
  var form = document.getElementById("register-form");
  if (!form) {
    return;
  }

  form.onsubmit = async function (event) {
    event.preventDefault();
    showMessage("register-message", "");

    var details = {
      name: form.elements.name.value,
      username: form.elements.username.value,
      email: form.elements.email.value,
      password: form.elements.password.value,
      area: form.elements.area.value,
      backup: form.elements.backup.value
    };

    try {
      var data = await apiRequest("/auth/register", "POST", details);
      saveSession(data);
      sessionStorage.setItem("auth-message", "Account created successfully. You are now logged in.");
      window.location.href = "./profile.html";
    } catch (error) {
      showMessage("register-message", error.message, true);
    }
  };
}
async function setupProfilePage() {
  var form = document.getElementById("profile-form");
  if (!form) {
    return;
  }

  var user = await loadCurrentUser();
  var prompt = document.getElementById("profile-login-prompt");
  var logoutButton = document.getElementById("logout-button");
  var passwordSection = document.getElementById("password-change-section");

  if (!user) {
    prompt.hidden = false;
    form.hidden = true;
    logoutButton.hidden = true;
    if (passwordSection) {
      passwordSection.hidden = true;
    }
    return;
  }

  prompt.hidden = true;
  form.hidden = false;
  logoutButton.hidden = false;
  if (passwordSection) {
    passwordSection.hidden = false;
  }

  form.elements.username.value = user.username || "";
  form.elements.name.value = user.name || "";
  form.elements.email.value = user.email || "";
  form.elements.area.value = user.area || "";
  form.elements.backup.value = user.backup || "None";
  showAuthMessage("profile-message");

  form.onsubmit = async function (event) {
    event.preventDefault();
    showMessage("profile-message", "");

    try {
      var data = await apiRequest("/users/me", "PUT", {
        name: form.elements.name.value,
        area: form.elements.area.value,
        backup: form.elements.backup.value
      });

      localStorage.setItem("currentUser", JSON.stringify(data.user));
      showMessage("profile-message", "Profile updated.");
    } catch (error) {
      showMessage("profile-message", error.message);
    }
  };

  var passwordForm = document.getElementById("password-change-form");
  if (passwordForm) {
    passwordForm.onsubmit = async function (event) {
      event.preventDefault();
      showMessage("password-change-message", "");

      if (passwordForm.elements.newPassword.value !== passwordForm.elements.confirmPassword.value) {
        showMessage("password-change-message", "The new passwords do not match.", true);
        return;
      }

      try {
        var result = await apiRequest("/users/me/password", "PUT", {
          currentPassword: passwordForm.elements.currentPassword.value,
          newPassword: passwordForm.elements.newPassword.value
        });
        saveSession(result);
        passwordForm.reset();
        showMessage("password-change-message", "Password changed successfully.");
      } catch (error) {
        showMessage("password-change-message", error.message, true);
      }
    };
  }

  logoutButton.onclick = async function () {
    try {
      await apiRequest("/auth/logout", "POST");
    } catch (error) {
    }
    clearSession();
    window.location.href = "./index.html";
  };

  loadSavedTips();
}

async function loadSavedTips() {
  var box = document.getElementById("saved-tips");
  if (!box) {
    return;
  }

  var user = getCurrentUser();
  if (!user) {
    box.innerHTML = '<p class="empty-state">No saved tips yet. Browse <a href="./tips.html">community tips</a> to bookmark one.</p>';
    return;
  }

  try {
    var tips = await apiRequest("/tips?bookmarked=true", "GET");
    if (tips.length === 0) {
      box.innerHTML = '<p class="empty-state">No saved tips yet. Browse <a href="./tips.html">community tips</a> to bookmark one.</p>';
      return;
    }

    var html = "";
    for (var i = 0; i < tips.length; i++) {
      var tip = tips[i];
      html += '<div class="tip-card">';
      html += '<span class="tip-category">' + safeText(tip.category) + '</span>';
      html += '<h3>' + safeText(tip.title) + '</h3>';
      html += '<p>' + safeText(tip.body) + '</p>';
      html += '<button class="confirm-button" onclick="removeBookmark(' + tip.id + ')">Remove bookmark</button>';
      html += '</div>';
    }
    box.innerHTML = html;
  } catch (error) {
    box.innerHTML = '<p class="empty-state">Could not load saved tips.</p>';
  }
}

async function removeBookmark(id) {
  try {
    await apiRequest("/tips/" + id + "/bookmark", "POST");
    loadSavedTips();
  } catch (error) {
    alert(error.message);
  }
}
async function setupFeedPage() {
  var list = document.getElementById("report-list");
  if (!list) {
    return;
  }

  await loadCurrentUser();
  loadAdvisories();
  loadReports();

  var filterForm = document.getElementById("filter-form");
  filterForm.oninput = function () {
    loadReports();
  };
  filterForm.onchange = function () {
    loadReports();
  };

  document.getElementById("clear-filters").onclick = function () {
    filterForm.reset();
    loadReports();
  };

  var openButton = document.getElementById("open-report");
  var dialog = document.getElementById("report-dialog");
  var closeButton = document.getElementById("close-report");
  var cancelButton = document.getElementById("cancel-report");
  var reportForm = document.getElementById("report-form");

  openButton.onclick = function () {
    var user = getCurrentUser();
    var note = document.getElementById("report-login-note");
    var fields = document.getElementById("report-fields");
    var submit = document.getElementById("submit-report");

    if (user) {
      note.hidden = true;
      fields.hidden = false;
      submit.hidden = false;
    } else {
      note.hidden = false;
      fields.hidden = true;
      submit.hidden = true;
    }

    showMessage("report-message", "");
    dialog.showModal();
  };

  closeButton.onclick = function () {
    dialog.close();
  };

  cancelButton.onclick = function () {
    dialog.close();
  };

  reportForm.onsubmit = async function (event) {
    event.preventDefault();

    var details = {
      area: reportForm.elements.area.value,
      status: reportForm.elements.status.value,
      notes: reportForm.elements.notes.value,
      duration: reportForm.elements.duration.value
    };

    try {
      await apiRequest("/reports", "POST", details);
      reportForm.reset();
      showMessage("report-message", "Your report was shared.");
      loadReports();
      setTimeout(function () {
        dialog.close();
      }, 700);
    } catch (error) {
      showMessage("report-message", error.message);
    }
  };
}

async function loadReports() {
  var list = document.getElementById("report-list");
  if (!list) {
    return;
  }

  var areaSearch = document.getElementById("area-search").value.toLowerCase();
  var status = document.getElementById("status-filter").value;
  var recency = document.getElementById("recency-filter").value;
  var sortOrder = document.getElementById("sort-order").value;

  var url = "/reports";
  if (recency) {
    var since = new Date(Date.now() - Number(recency) * 60 * 60 * 1000).toISOString();
    url = "/reports?since=" + encodeURIComponent(since);
  }

  try {
    var reports = await apiRequest(url, "GET");
    var filtered = [];

    for (var i = 0; i < reports.length; i++) {
      var report = reports[i];
      var matchesArea = report.area.toLowerCase().indexOf(areaSearch) !== -1;
      var matchesStatus = status === "" || report.status === status;
      if (matchesArea && matchesStatus) {
        filtered.push(report);
      }
    }

    filtered.sort(function (a, b) {
      if (sortOrder === "oldest") {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    showReports(filtered);
  } catch (error) {
    showMessage("feed-message", error.message);
  }
}
function showReports(reports) {
  var list = document.getElementById("report-list");
  var user = getCurrentUser();

  if (reports.length === 0) {
    list.innerHTML = '<p class="empty-state">No reports to show.</p>';
    return;
  }

  var html = "";
  for (var i = 0; i < reports.length; i++) {
    var report = reports[i];
    var statusClass = "status-outage";
    if (report.status === "Power On") {
      statusClass = "status-power-on";
    } else if (report.status === "Low Voltage / Fluctuating") {
      statusClass = "status-low-voltage";
    }

    var confirmText = "Confirm / Upvote (" + report.confirmations + ")";
    var disabled = "";
    if (report.confirmedByCurrentUser) {
      confirmText = "Confirmed (" + report.confirmations + ")";
      disabled = "disabled";
    }

    html += '<article class="report-card">';
    html += '<div class="report-copy">';
    html += '<div class="report-meta"><h3>' + safeText(report.area) + '</h3>';
    html += '<span class="badge ' + statusClass + '">' + safeText(report.status) + '</span></div>';
    if (report.notes) {
      html += '<p class="report-notes">' + safeText(report.notes) + '</p>';
    }
    html += '<div class="report-subline">';
    if (report.duration) {
      html += '<span class="report-duration">' + safeText(report.duration) + '</span>';
    }
    html += '<span class="report-time">' + new Date(report.createdAt).toLocaleString() + '</span>';
    html += '</div></div>';
    html += '<div class="report-actions">';
    if (report.verified) {
      html += '<span class="verified"><span aria-hidden="true">✓</span> Verified</span>';
    }
    html += '<button class="confirm-button" ' + disabled + ' onclick="confirmReport(' + report.id + ')">' + confirmText + '</button>';
    html += '</div></article>';
  }

  list.innerHTML = html;
}

async function confirmReport(id) {
  var user = getCurrentUser();
  if (!user) {
    showMessage("feed-message", "Please log in to confirm a report.");
    return;
  }

  try {
    await apiRequest("/reports/" + id + "/confirm", "POST");
    showMessage("feed-message", "Thanks for confirming this report.");
    loadReports();
  } catch (error) {
    showMessage("feed-message", error.message);
  }
}

async function loadAdvisories() {
  var box = document.getElementById("advisory-strip");
  if (!box) {
    return;
  }

  try {
    var advisories = await apiRequest("/advisories", "GET");
    if (advisories.length === 0) {
      box.hidden = true;
      return;
    }

    var html = '<h2 class="advisory-strip-title">Community advisories</h2>';
    var limit = advisories.length;
    if (limit > 3) {
      limit = 3;
    }

    for (var i = 0; i < limit; i++) {
      var advisory = advisories[i];
      var area = advisory.area || "All areas";
      html += '<div class="advisory-item"><strong>' + safeText(area) + ':</strong> ' + safeText(advisory.message) + '</div>';
    }

    box.hidden = false;
    box.innerHTML = html;
  } catch (error) {
    box.hidden = true;
  }
}
async function setupSummaryPage() {
  var select = document.getElementById("summary-area");
  if (!select) {
    return;
  }

  await loadCurrentUser();
  var user = getCurrentUser();
  var reports = [];

  try {
    reports = await apiRequest("/reports", "GET");
  } catch (error) {
  }

  var areas = ["East Legon", "Madina", "Haatso", "Kumasi"];
  for (var i = 0; i < reports.length; i++) {
    if (areas.indexOf(reports[i].area) === -1) {
      areas.push(reports[i].area);
    }
  }
  if (user && user.area && areas.indexOf(user.area) === -1) {
    areas.push(user.area);
  }

  var options = "";
  for (var j = 0; j < areas.length; j++) {
    options += '<option value="' + areas[j] + '">' + areas[j] + '</option>';
  }
  select.innerHTML = options;

  if (user && user.area) {
    select.value = user.area;
  } else {
    select.value = "Haatso";
  }

  loadSummary();
  select.onchange = function () {
    loadSummary();
  };
}

async function loadSummary() {
  var select = document.getElementById("summary-area");
  var cards = document.getElementById("summary-cards");
  var area = select.value;

  try {
    var summary = await apiRequest("/areas/" + encodeURIComponent(area) + "/summary", "GET");

    var html = "";
    html += '<article class="summary-card"><div class="summary-copy"><p>Recent reports (24h)</p><div class="summary-value">' + summary.reportsLast24Hours + '</div><div class="summary-detail">In ' + area + '</div></div></article>';
    html += '<article class="summary-card"><div class="summary-copy"><p>Active outages / fluctuations</p><div class="summary-value">' + summary.activeOutagesAndFluctuations + '</div><div class="summary-detail">Needs attention</div></div></article>';
    html += '<article class="summary-card"><div class="summary-copy"><p>Dominant / latest status</p><div class="summary-value">' + (summary.latestStatus || "No data") + '</div><div class="summary-detail">' + (summary.mostCommonStatus ? "Most reported: " + summary.mostCommonStatus : "Latest report will appear here") + '</div></div></article>';

    cards.innerHTML = html;
  } catch (error) {
    cards.innerHTML = '<p class="empty-state">' + error.message + '</p>';
  }
}
async function setupTipsPage() {
  var list = document.getElementById("tips-list");
  if (!list) {
    return;
  }

  await loadCurrentUser();
  loadTips();

  document.getElementById("tip-category").onchange = function () {
    loadTips();
  };

  document.getElementById("tip-search").oninput = function () {
    loadTips();
  };
}

async function loadTips() {
  var list = document.getElementById("tips-list");
  var category = document.getElementById("tip-category").value;
  var search = document.getElementById("tip-search").value;

  var url = "/tips";
  var params = [];
  if (category) {
    params.push("category=" + encodeURIComponent(category));
  }
  if (search) {
    params.push("search=" + encodeURIComponent(search));
  }
  if (params.length > 0) {
    url = "/tips?" + params.join("&");
  }

  try {
    var tips = await apiRequest(url, "GET");
    var user = getCurrentUser();

    if (tips.length === 0) {
      list.innerHTML = '<p class="empty-state">No tips match your filters.</p>';
      return;
    }

    var html = "";
    for (var i = 0; i < tips.length; i++) {
      var tip = tips[i];
      html += '<article class="tip-card">';
      html += '<span class="tip-category">' + tip.category + '</span>';
      html += '<h2>' + safeText(tip.title) + '</h2>';
      html += '<p>' + tip.body + '</p>';

      if (user) {
        var text = "Bookmark tip";
        if (tip.bookmarked) {
          text = "Remove bookmark";
        }
        html += '<button class="confirm-button" onclick="toggleTipBookmark(' + tip.id + ')">' + text + '</button>';
      } else {
        html += '<a class="confirm-button" href="./login.html">Log in to bookmark</a>';
      }

      html += '</article>';
    }

    list.innerHTML = html;
  } catch (error) {
    list.innerHTML = '<p class="empty-state">' + error.message + '</p>';
  }
}

async function toggleTipBookmark(id) {
  try {
    await apiRequest("/tips/" + id + "/bookmark", "POST");
    loadTips();
  } catch (error) {
    alert(error.message);
  }
}
async function setupAdminPage() {
  var content = document.getElementById("admin-content");
  if (!content) {
    return;
  }

  var user = await loadCurrentUser();
  var denied = document.getElementById("admin-denied");

  if (!user || user.role !== "admin") {
    denied.hidden = false;
    content.hidden = true;
    return;
  }

  denied.hidden = true;
  content.hidden = false;
  showAuthMessage("admin-auth-message");

  loadAdminMetrics();
  loadAdminReports();
  loadAdminAdvisories();
  loadAdminPasswordResetRequests();
  window.setInterval(loadAdminPasswordResetRequests, 30000);

  var form = document.getElementById("advisory-form");
  form.onsubmit = async function (event) {
    event.preventDefault();

    var details = {
      area: form.elements.area.value,
      message: form.elements.message.value
    };

    try {
      if (form.elements.id.value) {
        await apiRequest("/advisories/" + form.elements.id.value, "PUT", details);
        showMessage("advisory-message", "Advisory updated.");
      } else {
        await apiRequest("/advisories", "POST", details);
        showMessage("advisory-message", "Advisory published.");
      }

      form.reset();
      form.elements.id.value = "";
      document.getElementById("advisory-form-heading").textContent = "Add an advisory";
      document.getElementById("advisory-submit").textContent = "Publish advisory";
      document.getElementById("cancel-advisory-edit").hidden = true;
      loadAdminAdvisories();
    } catch (error) {
      showMessage("advisory-message", error.message);
    }
  };

  document.getElementById("cancel-advisory-edit").onclick = function () {
    form.reset();
    form.elements.id.value = "";
    document.getElementById("advisory-form-heading").textContent = "Add an advisory";
    document.getElementById("advisory-submit").textContent = "Publish advisory";
    document.getElementById("cancel-advisory-edit").hidden = true;
  };
}

async function loadAdminPasswordResetRequests() {
  try {
    var requests = await apiRequest("/admin/password-reset-requests", "GET");
    var html = "";
    var pendingCount = 0;

    if (requests.length === 0) {
      html = '<tr><td colspan="5">There are no password reset requests.</td></tr>';
    }

    for (var i = 0; i < requests.length; i++) {
      var request = requests[i];
      if (request.status === "pending") {
        pendingCount++;
      }
      html += "<tr>";
      html += "<td>" + safeText(request.name) + " (" + safeText(request.username) + ")</td>";
      html += "<td>" + safeText(request.email) + "</td>";
      html += "<td>" + new Date(request.createdAt).toLocaleString() + "</td>";
      html += "<td>" + safeText(request.status);
      if (request.status === "approved" && request.tokenExpiresAt) {
        html += "<br>Code expires " + new Date(request.tokenExpiresAt).toLocaleString();
      }
      html += "</td><td><div class=\"admin-actions\">";
      if (request.status === "pending") {
        html += '<button class="button button-secondary" onclick="approvePasswordResetRequest(' + Number(request.id) + ')">Approve</button>';
        html += '<button class="button button-secondary" onclick="rejectPasswordResetRequest(' + Number(request.id) + ')">Reject</button>';
      }
      html += "</div></td></tr>";
    }

    window.adminPasswordResetRequests = requests;
    document.getElementById("password-reset-requests").innerHTML = html;
    var notification = document.getElementById("admin-notification");
    notification.hidden = pendingCount === 0;
    document.getElementById("admin-notification-text").textContent =
      pendingCount + (pendingCount === 1
        ? " password reset request needs your review."
        : " password reset requests need your review.");
  } catch (error) {
    showMessage("password-reset-admin-message", error.message, true);
  }
}

async function approvePasswordResetRequest(id) {
  try {
    var result = await apiRequest("/admin/password-reset-requests/" + id + "/approve", "POST");
    var requests = window.adminPasswordResetRequests || [];
    var email = "the user";
    for (var i = 0; i < requests.length; i++) {
      if (String(requests[i].id) === String(id)) {
        email = requests[i].email;
        break;
      }
    }

    var message = document.getElementById("password-reset-token-result");
    message.textContent = "Approved for " + email + ". Verify the user's identity separately, then give this one-time code to them privately. It expires in 15 minutes: " + result.resetToken;
    message.hidden = false;
    showMessage("password-reset-admin-message", "");
    loadAdminPasswordResetRequests();
  } catch (error) {
    showMessage("password-reset-admin-message", error.message, true);
  }
}

async function rejectPasswordResetRequest(id) {
  try {
    await apiRequest("/admin/password-reset-requests/" + id + "/reject", "POST");
    document.getElementById("password-reset-token-result").hidden = true;
    showMessage("password-reset-admin-message", "Password reset request rejected.");
    loadAdminPasswordResetRequests();
  } catch (error) {
    showMessage("password-reset-admin-message", error.message, true);
  }
}

async function loadAdminMetrics() {
  try {
    var metrics = await apiRequest("/admin/metrics", "GET");
    document.getElementById("admin-metrics").innerHTML =
      '<article class="metric-card"><p>Total reports</p><strong>' + metrics.totalReports + '</strong></article>' +
      '<article class="metric-card"><p>Active outage areas</p><strong>' + metrics.activeOutageAreas + '</strong></article>' +
      '<article class="metric-card"><p>Registered users</p><strong>' + metrics.registeredUsers + '</strong></article>';
  } catch (error) {
    showMessage("advisory-message", error.message);
  }
}

async function loadAdminReports() {
  try {
    var reports = await apiRequest("/reports", "GET");
    var html = "";

    if (reports.length === 0) {
      html = '<tr><td colspan="5">There are no reports to moderate.</td></tr>';
    }

    for (var i = 0; i < reports.length; i++) {
      var report = reports[i];
      html += '<tr>';
      html += '<td><strong>' + safeText(report.area) + '</strong></td>';
      html += '<td>' + safeText(report.status) + '</td>';
      html += '<td>' + safeText(report.notes || "No additional notes") + '<br>' + (report.verified ? "Verified" : "Needs review") + '</td>';
      html += '<td>' + new Date(report.createdAt).toLocaleString() + '</td>';
      html += '<td><div class="admin-actions">';
      if (!report.verified) {
        html += '<button class="button button-secondary" onclick="verifyReport(' + report.id + ')">Verify</button>';
      }
      html += '<button class="button button-secondary" onclick="deleteReport(' + report.id + ')">Delete</button>';
      html += '</div></td></tr>';
    }

    document.getElementById("admin-reports").innerHTML = html;
  } catch (error) {
    showMessage("advisory-message", error.message);
  }
}

async function verifyReport(id) {
  try {
    await apiRequest("/reports/" + id + "/verify", "PUT");
    loadAdminReports();
    loadAdminMetrics();
  } catch (error) {
    showMessage("advisory-message", error.message);
  }
}

async function deleteReport(id) {
  try {
    await apiRequest("/reports/" + id, "DELETE");
    loadAdminReports();
    loadAdminMetrics();
  } catch (error) {
    showMessage("advisory-message", error.message);
  }
}
async function loadAdminAdvisories() {
  try {
    var advisories = await apiRequest("/advisories", "GET");
    var html = "";

    if (advisories.length === 0) {
      html = '<li class="small-muted">No advisories have been posted.</li>';
    }

    for (var i = 0; i < advisories.length; i++) {
      var advisory = advisories[i];
      var area = advisory.area || "All areas";
      html += '<li><strong>' + safeText(area) + ':</strong> ' + safeText(advisory.message);
      html += '<div class="small-muted">' + new Date(advisory.createdAt).toLocaleString() + '</div>';
      html += '<div class="advisory-actions">';
      html += '<button class="confirm-button" onclick="startEditAdvisory(' + advisory.id + ')">Edit</button>';
      html += '<button class="confirm-button" onclick="deleteAdvisory(' + advisory.id + ')">Delete</button>';
      html += '</div></li>';
    }

    document.getElementById("advisory-list").innerHTML = html;
    window.adminAdvisories = advisories;
  } catch (error) {
    showMessage("advisory-message", error.message);
  }
}

function startEditAdvisory(id) {
  var advisories = window.adminAdvisories || [];
  var selected = null;

  for (var i = 0; i < advisories.length; i++) {
    if (advisories[i].id == id) {
      selected = advisories[i];
    }
  }

  if (!selected) {
    showMessage("advisory-message", "Advisory could not be found.");
    return;
  }

  var form = document.getElementById("advisory-form");
  form.elements.id.value = selected.id;
  form.elements.area.value = selected.area || "";
  form.elements.message.value = selected.message;
  document.getElementById("advisory-form-heading").textContent = "Edit advisory";
  document.getElementById("advisory-submit").textContent = "Save changes";
  document.getElementById("cancel-advisory-edit").hidden = false;
}

async function deleteAdvisory(id) {
  try {
    await apiRequest("/advisories/" + id, "DELETE");
    loadAdminAdvisories();
  } catch (error) {
    showMessage("advisory-message", error.message);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  await loadCurrentUser();
  setupNav();
  setupLoginPage();
  setupPasswordResetRequestPage();
  setupPasswordResetPage();
  setupRegisterPage();
  setupProfilePage();
  setupFeedPage();
  setupSummaryPage();
  setupTipsPage();
  setupAdminPage();
});
