// Updates the shared navigation and exposes the current account session helpers.
(function () {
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
      user = await window.GridApi.restoreSession();
    } catch (error) {
      console.warn(error.message);
      user = null;
    }
    const adminLink = document.querySelector(".admin-link");
    const authLink = document.querySelector(".auth-link");
    if (adminLink) adminLink.hidden = !user || user.role !== "admin";
    if (authLink && user) {
      authLink.textContent = "Log Out";
      authLink.href = "./index.html";
      authLink.addEventListener("click", async function (event) {
        event.preventDefault();
        await window.GridAuth.logout();
        window.location.href = "./index.html";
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
    window.addEventListener("hashchange", updateActiveNavigation);
  });
})();
