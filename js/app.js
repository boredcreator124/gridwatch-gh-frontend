(function () {
  let sessionPromise;

  function byId(id) {
    return document.getElementById(id);
  }

  function setMessage(target, text, isError) {
    target.textContent = text;
    target.classList.toggle("error", Boolean(isError));
  }

  function showEmptyState(target, message) {
    target.innerHTML = '<div class="empty-state">' +
      window.escapeText(message) + "</div>";
  }

  function fillAreaOptions(target, areas, showLabels) {
    target.innerHTML = areas.map(function (area) {
      const safeArea = window.escapeText(area);
      return '<option value="' + safeArea + '">' +
        (showLabels ? safeArea : "") + "</option>";
    }).join("");
  }

  function savedTipsEmptyState() {
    return '<div class="empty-state">No saved tips yet. Browse ' +
      '<a href="./tips.html">community tips</a> to bookmark one.</div>';
  }

  function restoreSession(options) {
    const force = options && options.force;
    if (force || !sessionPromise) {
      sessionPromise = window.GridApi.restoreSession().catch(function (error) {
        sessionPromise = null;
        throw error;
      });
    }
    return sessionPromise;
  }

  async function logoutAndRedirect() {
    try {
      await window.GridAuth.logout();
    } finally {
      sessionPromise = Promise.resolve(null);
      window.location.href = "./index.html";
    }
  }

  function resetSession(user) {
    sessionPromise = Promise.resolve(user || null);
  }

  function formatTime(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Time unavailable"
      : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  function updateActiveNavigation() {
    const path = window.location.pathname.endsWith("/")
      ? window.location.pathname + "index.html"
      : window.location.pathname;
    const hash = window.location.hash;

    document.querySelectorAll(".nav-links a").forEach(function (link) {
      const destination = new URL(link.href, window.location.href);
      const active = destination.pathname === path && destination.hash === hash;
      link.classList.toggle("active", active);
      if (active) {
        link.setAttribute("aria-current", hash ? "location" : "page");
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
        await logoutAndRedirect();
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

  window.GridUI = {
    byId: byId,
    setMessage: setMessage,
    showEmptyState: showEmptyState,
    fillAreaOptions: fillAreaOptions,
    savedTipsEmptyState: savedTipsEmptyState,
    restoreSession: restoreSession,
    resetSession: resetSession,
    logoutAndRedirect: logoutAndRedirect,
    formatTime: formatTime
  };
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
      window.GridFeed.initFeed();
      window.GridFeed.loadAdvisories();
    }
    if (byId("admin-content")) window.GridAccount.initAdmin();
    if (byId("summary-area")) window.GridFeed.initSummary();
    if (byId("tips-list")) window.GridFeed.initTips();
    if (byId("profile-form")) window.GridAccount.initProfile();
    if (byId("login-form")) window.GridAccount.initLogin();
    if (byId("register-form")) window.GridAccount.initRegister();
  });
})();
