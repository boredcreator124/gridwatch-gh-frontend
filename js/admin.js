(() => {
  const escape = (value) => GridWatchAPI.escapeHTML(value);

  const state = {
    user: null,
    reports: [],
    tips: [],
    editingTipId: null
  };

  function excerpt(text, maxLength) {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (cleaned.length <= maxLength) return cleaned;
    return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
  }

  function showAccessDenied(user) {
    const denied = document.getElementById('accessDenied');
    const email = document.getElementById('deniedEmail');
    const countdown = document.getElementById('deniedCountdown');
    if (denied) denied.hidden = false;
    if (email) email.textContent = user.email;

    let remaining = 6;

    const updateCountdown = () => {
      if (countdown) countdown.textContent = `${remaining}s`;
    };

    updateCountdown();
    const timer = window.setInterval(() => {
      remaining -= 1;
      updateCountdown();
      if (remaining <= 0) {
        window.clearInterval(timer);
        window.location.replace('./index.html');
      }
    }, 1000);
  }

  async function loadMetrics() {
    const metrics = await GridWatchAPI.getMetrics();
    const reports = document.getElementById('metricTotalReports');
    const areas = document.getElementById('metricActiveAreas');
    const users = document.getElementById('metricRegisteredUsers');
    if (reports) reports.textContent = metrics.totalReports;
    if (areas) areas.textContent = metrics.activeOutageAreas;
    if (users) users.textContent = metrics.registeredUsers;
  }

  function renderReports() {
    const tbody = document.getElementById('adminReportRows');
    if (!tbody) return;

    if (!state.reports.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">No outage reports have been submitted yet.</td></tr>';
      return;
    }

    tbody.innerHTML = state.reports.map((report) => {
      const meta = GridWatchAPI.STATUS[report.status] || GridWatchAPI.STATUS.outage;
      const upvotes = Array.isArray(report.upvotes) ? report.upvotes.length : 0;
      const notes = report.notes || 'No notes provided.';

      return `
        <tr>
          <td><strong>${escape(report.area)}</strong></td>
          <td><span class="badge ${meta.badgeClass}"><span class="dot"></span>${escape(meta.label)}</span></td>
          <td class="cell-notes" title="${escape(notes)}">${escape(excerpt(notes, 72))}</td>
          <td>${escape(report.authorName || 'Community member')}</td>
          <td class="cell-time">${escape(GridWatchAPI.formatRelativeTime(report.createdAt))}</td>
          <td>${upvotes}</td>
          <td>${report.verified
            ? '<span class="badge badge-verified"><span aria-hidden="true">✓</span> Verified</span>'
            : '<span class="badge badge-neutral">Pending</span>'}</td>
          <td>
            <div class="table-actions">
              <button class="btn btn-outline btn-xs" type="button" data-verify-id="${escape(report.id)}" data-verified="${report.verified}">
                ${report.verified ? 'Unverify' : 'Verify'}
              </button>
              <button class="btn btn-danger btn-xs" type="button" data-delete-report="${escape(report.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  async function refreshModeration() {
    state.reports = await GridWatchAPI.getReports();
    renderReports();
    await loadMetrics();
  }

  function renderAdvisories() {
    const list = document.getElementById('adminTipList');
    const count = document.getElementById('adminTipCount');
    if (!list) return;

    if (count) {
      count.textContent = `${state.tips.length} ${state.tips.length === 1 ? 'guide' : 'guides'}`;
    }

    if (!state.tips.length) {
      list.innerHTML = '<p class="muted">No safety guides have been published yet.</p>';
      return;
    }

    list.innerHTML = state.tips.map((tip) => `
      <article class="admin-tip">
        <div class="admin-tip-main">
          <div class="tip-card-top">
            <span class="badge badge-category">${escape(tip.category)}</span>
            ${tip.official
              ? '<span class="badge badge-official">Official</span>'
              : '<span class="badge badge-neutral">Community</span>'}
          </div>
          <h3>${escape(tip.title)}</h3>
          <p>${escape(excerpt(tip.content, 180))}</p>
          <span class="admin-tip-meta">By ${escape(tip.authorName || 'GRIDWATCH Admin')} · updated ${escape(GridWatchAPI.formatRelativeTime(tip.updatedAt || tip.createdAt))}</span>
        </div>
        <div class="admin-tip-actions">
          <button class="btn btn-outline btn-sm" type="button" data-edit-tip="${escape(tip.id)}">Edit</button>
          <button class="btn btn-danger btn-sm" type="button" data-delete-tip="${escape(tip.id)}">Delete</button>
        </div>
      </article>
    `).join('');
  }

  async function refreshAdvisories() {
    state.tips = await GridWatchAPI.getTips();
    renderAdvisories();
  }

  function populateAdvisoryCategories() {
    const select = document.getElementById('advisoryCategory');
    if (!select) return;
    select.innerHTML = GridWatchAPI.TIP_CATEGORIES
      .map((category) => `<option value="${escape(category)}">${escape(category)}</option>`)
      .join('');
  }

  function resetAdvisoryForm() {
    const form = document.getElementById('advisoryForm');
    const hiddenId = document.getElementById('advisoryId');
    const title = document.getElementById('advisoryFormTitle');
    const submitButton = document.getElementById('advisorySubmitBtn');
    const cancelButton = document.getElementById('advisoryCancelBtn');
    const errorBox = document.getElementById('advisoryFormError');

    state.editingTipId = null;
    if (form) form.reset();
    if (hiddenId) hiddenId.value = '';
    if (title) title.textContent = 'Publish a new advisory';
    if (submitButton) submitButton.textContent = 'Publish advisory';
    if (cancelButton) cancelButton.hidden = true;
    GridWatchAuth.showFormError(errorBox, '');
  }

  function startEditTip(tipId) {
    const tip = state.tips.find((item) => item.id === tipId);
    if (!tip) return;

    const form = document.getElementById('advisoryForm');
    const hiddenId = document.getElementById('advisoryId');
    const title = document.getElementById('advisoryFormTitle');
    const titleInput = document.getElementById('advisoryTitle');
    const categoryInput = document.getElementById('advisoryCategory');
    const contentInput = document.getElementById('advisoryContent');
    const submitButton = document.getElementById('advisorySubmitBtn');
    const cancelButton = document.getElementById('advisoryCancelBtn');
    const errorBox = document.getElementById('advisoryFormError');

    state.editingTipId = tip.id;
    if (hiddenId) hiddenId.value = tip.id;
    if (titleInput) titleInput.value = tip.title;
    if (categoryInput) categoryInput.value = tip.category;
    if (contentInput) contentInput.value = tip.content;
    if (title) title.textContent = 'Edit advisory';
    if (submitButton) submitButton.textContent = 'Save changes';
    if (cancelButton) cancelButton.hidden = false;
    GridWatchAuth.showFormError(errorBox, '');

    if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (titleInput) titleInput.focus();
  }

  function setupReportActions() {
    const tbody = document.getElementById('adminReportRows');
    if (!tbody) return;

    tbody.addEventListener('click', async (event) => {
      const verifyButton = event.target.closest('[data-verify-id]');
      if (verifyButton) {
        const reportId = verifyButton.dataset.verifyId;
        const nextVerified = verifyButton.dataset.verified !== 'true';
        verifyButton.disabled = true;

        try {
          await GridWatchAPI.setReportVerified(reportId, nextVerified);
          GridWatchAuth.showToast(
            nextVerified ? 'Report marked as verified.' : 'Verification removed.',
            'success'
          );
          await refreshModeration();
        } catch (error) {
          GridWatchAuth.showToast(error.message || 'Unable to update verification.', 'error');
          verifyButton.disabled = false;
        }
        return;
      }

      const deleteButton = event.target.closest('[data-delete-report]');
      if (deleteButton) {
        const reportId = deleteButton.dataset.deleteReport;
        const report = state.reports.find((item) => item.id === reportId);
        const label = report ? report.area : 'this';
        if (!window.confirm(`Delete the ${label} report? This cannot be undone.`)) return;

        deleteButton.disabled = true;

        try {
          await GridWatchAPI.deleteReport(reportId);
          GridWatchAuth.showToast('Report deleted.', 'success');
          await refreshModeration();
        } catch (error) {
          GridWatchAuth.showToast(error.message || 'Unable to delete the report.', 'error');
          deleteButton.disabled = false;
        }
      }
    });
  }

  function setupAdvisoryActions() {
    const form = document.getElementById('advisoryForm');
    const cancelButton = document.getElementById('advisoryCancelBtn');
    const list = document.getElementById('adminTipList');

    if (cancelButton) {
      cancelButton.addEventListener('click', resetAdvisoryForm);
    }

    if (form) {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const errorBox = document.getElementById('advisoryFormError');
        const submitButton = document.getElementById('advisorySubmitBtn');
        const title = document.getElementById('advisoryTitle').value.trim();
        const category = document.getElementById('advisoryCategory').value;
        const content = document.getElementById('advisoryContent').value.trim();

        GridWatchAuth.showFormError(errorBox, '');

        if (title.length < 4) {
          GridWatchAuth.showFormError(errorBox, 'Please enter a clear advisory title.');
          return;
        }
        if (!category) {
          GridWatchAuth.showFormError(errorBox, 'Please choose a category.');
          return;
        }
        if (content.length < 20) {
          GridWatchAuth.showFormError(errorBox, 'Advisory content must be at least 20 characters.');
          return;
        }

        const editingId = state.editingTipId;
        const originalLabel = submitButton.textContent;
        submitButton.disabled = true;
        submitButton.textContent = editingId ? 'Saving...' : 'Publishing...';

        try {
          if (editingId) {
            await GridWatchAPI.updateTip(editingId, { title, category, content });
            GridWatchAuth.showToast('Advisory updated.', 'success');
          } else {
            await GridWatchAPI.addTip({
              title,
              category,
              content,
              authorId: state.user.id,
              official: true
            });
            GridWatchAuth.showToast('Official advisory published.', 'success');
          }

          resetAdvisoryForm();
          await refreshAdvisories();
        } catch (error) {
          GridWatchAuth.showFormError(errorBox, error.message || 'Unable to save the advisory.');
        } finally {
          submitButton.disabled = false;
          submitButton.textContent = state.editingTipId ? 'Save changes' : 'Publish advisory';
        }
      });
    }

    if (list) {
      list.addEventListener('click', async (event) => {
        const editButton = event.target.closest('[data-edit-tip]');
        if (editButton) {
          startEditTip(editButton.dataset.editTip);
          return;
        }

        const deleteButton = event.target.closest('[data-delete-tip]');
        if (!deleteButton) return;
        if (!window.confirm('Delete this safety advisory? It will be removed from every user\'s bookmarks.')) return;

        deleteButton.disabled = true;

        try {
          await GridWatchAPI.deleteTip(deleteButton.dataset.deleteTip);
          if (state.editingTipId === deleteButton.dataset.deleteTip) resetAdvisoryForm();
          GridWatchAuth.showToast('Advisory deleted.', 'success');
          await refreshAdvisories();
        } catch (error) {
          GridWatchAuth.showToast(error.message || 'Unable to delete the advisory.', 'error');
          deleteButton.disabled = false;
        }
      });
    }
  }

  async function init() {
    try {
      const guard = await GridWatchAuth.requireAdmin();
      if (!guard.user) return;

      const loading = document.getElementById('adminLoading');
      if (loading) loading.hidden = true;

      if (guard.denied) {
        showAccessDenied(guard.user);
        return;
      }

      state.user = guard.user;
      const content = document.getElementById('adminContent');
      if (content) content.hidden = false;

      populateAdvisoryCategories();
      setupReportActions();
      setupAdvisoryActions();

      await Promise.all([
        refreshModeration(),
        refreshAdvisories()
      ]);
    } catch (error) {
      console.error('Unable to initialise the admin dashboard.', error);
      GridWatchAuth.showToast('Unable to load the admin dashboard. Please refresh the page.', 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
