// Filters safety tips and lets signed-in users manage their bookmarks.
(function () {
  let tips = [];

  function renderTips() {
    const user = window.GridApi.getCurrentUser();
    const list = document.getElementById("tips-list");
    if (tips.length === 0) {
      list.innerHTML = '<div class="empty-state">No tips match your filters.</div>';
      return;
    }
    list.innerHTML = tips.map(function (tip) {
      const isSaved = Boolean(user && tip.bookmarked);
      const action = user
        ? '<button class="confirm-button" type="button" data-save="' + window.escapeText(tip.id) + '">' + (isSaved ? "Remove bookmark" : "Bookmark tip") + "</button>"
        : '<a class="confirm-button" href="./login.html">Log in to bookmark</a>';
      return '<article class="tip-card"><span class="tip-category">' + window.escapeText(tip.category) +
        "</span><h2>" + window.escapeText(tip.title) + "</h2><p>" + window.escapeText(tip.body) +
        "</p>" + action + "</article>";
    }).join("");
  }

  async function loadTips() {
    const category = document.getElementById("tip-category").value;
    const search = document.getElementById("tip-search").value.trim();
    try {
      tips = await window.GridApi.getTips({ category: category, search: search });
      renderTips();
    } catch (error) {
      document.getElementById("tips-list").innerHTML =
        '<div class="empty-state">' + window.escapeText(error.message) + "</div>";
    }
  }

  document.addEventListener("DOMContentLoaded", async function () {
    try {
      await window.GridApi.restoreSession();
    } catch (error) {
      document.getElementById("tips-list").innerHTML =
        '<div class="empty-state">' + window.escapeText(error.message) + "</div>";
      return;
    }
    await loadTips();
    document.getElementById("tip-category").addEventListener("change", loadTips);
    document.getElementById("tip-search").addEventListener("input", loadTips);
    document.getElementById("tips-list").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-save]");
      if (!button) return;
      try {
        await window.GridApi.toggleSavedTip(button.dataset.save);
        await loadTips();
      } catch (error) {
        document.getElementById("tips-list").innerHTML =
          '<div class="empty-state">' + window.escapeText(error.message) + "</div>";
      }
    });
  });
})();
