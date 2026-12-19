// Filters the static tip list and stores bookmarks for the signed-in user.
(function () {
  let tips = [];

  function renderTips() {
    const category = document.getElementById("tip-category").value;
    const user = window.GridApi.getCurrentUser();
    const visible = tips.filter(function (tip) { return !category || tip.category === category; });
    const list = document.getElementById("tips-list");
    if (visible.length === 0) {
      list.innerHTML = '<div class="empty-state">No tips in this category.</div>';
      return;
    }
    list.innerHTML = visible.map(function (tip) {
      const isSaved = Boolean(user && user.savedTips && user.savedTips.includes(tip.id));
      const action = user
        ? '<button class="confirm-button" type="button" data-save="' + window.escapeText(tip.id) + '">' + (isSaved ? "Remove bookmark" : "Bookmark tip") + "</button>"
        : '<a class="confirm-button" href="login.html">Log in to bookmark</a>';
      return '<article class="tip-card"><span class="tip-category">' + window.escapeText(tip.category) + "</span><h2>" + window.escapeText(tip.title) +
        "</h2><p>" + window.escapeText(tip.text) + action + "</article>";
    }).join("");
  }

  document.addEventListener("DOMContentLoaded", async function () {
    tips = await window.GridApi.getTips();
    renderTips();
    document.getElementById("tip-category").addEventListener("change", renderTips);
    document.getElementById("tips-list").addEventListener("click", async function (event) {
      const button = event.target.closest("[data-save]");
      if (!button) return;
      try {
        await window.GridApi.toggleSavedTip(button.dataset.save);
        renderTips();
      } catch (error) {
        window.alert(error.message);
      }
    });
  });
})();
