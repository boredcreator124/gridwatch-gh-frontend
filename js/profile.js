// Loads and saves the signed-in user's details and bookmarked tips.
(function () {
  async function renderSavedTips() {
    const target = document.getElementById("saved-tips");
    const user = window.GridApi.getCurrentUser();
    if (!user) {
      target.innerHTML = '<div class="empty-state">No saved tips yet. Browse <a href="./tips.html">community tips</a> to bookmark one.</div>';
      return;
    }

    const saved = await window.GridApi.getTips({ bookmarked: true });
    if (saved.length === 0) {
      target.innerHTML = '<div class="empty-state">No saved tips yet. Browse <a href="./tips.html">community tips</a> to bookmark one.</div>';
      return;
    }
    target.innerHTML = saved.map(function (tip) {
      return '<article class="tip-card"><span class="tip-category">' + window.escapeText(tip.category) + '</span><h3>' + window.escapeText(tip.title) +
        '</h3><p>' + window.escapeText(tip.body) + '</p><button class="confirm-button" type="button" data-unsave="' +
        window.escapeText(tip.id) + '">Remove bookmark</button></article>';
    }).join("");
  }

  document.addEventListener("DOMContentLoaded", async function () {
    const form = document.getElementById("profile-form");
    const message = document.getElementById("profile-message");
    const logoutButton = document.getElementById("logout-button");
    let user = null;
    try {
      user = await window.GridApi.restoreSession();
    } catch (error) {
      message.textContent = error.message;
      message.classList.add("error");
      user = null;
    }
    if (!user) {
      document.getElementById("profile-login-prompt").hidden = false;
    } else {
      form.hidden = false;
      logoutButton.hidden = false;
      form.elements.username.value = user.username || "";
      form.elements.name.value = user.name;
      form.elements.email.value = user.email;
      form.elements.area.value = user.area;
      form.elements.backup.value = user.backup;
    }

    document.getElementById("known-areas").innerHTML = window.GridApi.areas.map(function (area) {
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
      }
    });
    logoutButton.addEventListener("click", async function () {
      await window.GridAuth.logout();
      window.location.href = "./index.html";
    });
    document.getElementById("saved-tips").addEventListener("click", async function (event) {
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
  });
})();
