(function () {
  async function loadAdvisories() {
    const target = document.getElementById('advisory-strip');
    if (!target) return;
    try {
      const items = await window.GridApi.getAdvisories();
      const recent = items.slice(0, 3);
      if (!recent.length) { target.hidden = true; return; }
      target.hidden = false;
      target.innerHTML = '<h2 class="advisory-strip-title">Community advisories</h2>' +
        recent.map(function (a) {
          const where = a.area ? window.escapeText(a.area) : 'All areas';
          return '<div class="advisory-item"><strong>' + where + ':</strong> ' + window.escapeText(a.message) + '</div>';
        }).join('');
    } catch (_e) { target.hidden = true; }
  }
  document.addEventListener('DOMContentLoaded', loadAdvisories);
})();
