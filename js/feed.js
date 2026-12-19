(() => {
  const escape = (value) => GridWatchAPI.escapeHTML(value);

  const state = {
    user: null,
    reports: [],
    filters: {
      search: '',
      status: 'all',
      recency: 'newest'
    }
  };

  let searchTimer = null;

  function excerpt(text, maxLength) {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (cleaned.length <= maxLength) return cleaned;
    return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
  }

  function statusMeta(key) {
    return GridWatchAPI.STATUS[key] || GridWatchAPI.STATUS.outage;
  }

  function renderComposer() {
    const container = document.getElementById('reportComposer');
    if (!container) return;

    if (!state.user) {
      container.innerHTML = `
        <div class="guest-prompt">
          <div class="guest-prompt-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M7 10V7a5 5 0 0 1 10 0v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
              <rect x="4" y="10" width="16" height="11" rx="2.5" stroke="currentColor" stroke-width="1.8"/>
              <circle cx="12" cy="15.5" r="1.4" fill="currentColor"/>
            </svg>
          </div>
          <h3>Log in to report a power status</h3>
          <p>Share outages, restorations, and voltage problems with neighbours across Ghana.</p>
          <div class="guest-prompt-actions">
            <a class="btn btn-primary" href="./login.html?next=index.html">Log in</a>
            <a class="btn btn-outline" href="./register.html">Create an account</a>
          </div>
        </div>
      `;
      return;
    }

    const areaOptions = GridWatchAPI.AREAS
      .map((area) => `<option value="${escape(area)}"></option>`)
      .join('');

    const statusOptions = Object.values(GridWatchAPI.STATUS)
      .map((status) => `<option value="${escape(status.key)}">${escape(status.label)}</option>`)
      .join('');

    container.innerHTML = `
      <form id="reportForm" class="report-form" novalidate>
        <datalist id="reportAreaOptions">${areaOptions}</datalist>
        <div class="form-grid">
          <div class="field">
            <label for="reportArea">Area / neighbourhood</label>
            <input id="reportArea" name="area" type="text" list="reportAreaOptions" maxlength="80" autocomplete="off" value="${escape(state.user.neighborhood || '')}" placeholder="e.g. East Legon" required>
          </div>
          <div class="field">
            <label for="reportStatus">Power status</label>
            <select id="reportStatus" name="status" required>
              <option value="" selected disabled>Select status</option>
              ${statusOptions}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="reportNotes">Estimated duration or notes <span class="optional">(optional)</span></label>
          <input id="reportNotes" name="notes" type="text" maxlength="240" placeholder="e.g. Estimated 2–3 hours; transformer fault">
        </div>
        <div class="form-actions">
          <span class="form-hint">A timestamp is added automatically.</span>
          <button class="btn btn-primary" type="submit">Post report</button>
        </div>
      </form>
    `;

    const form = document.getElementById('reportForm');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      const areaInput = document.getElementById('reportArea');
      const statusInput = document.getElementById('reportStatus');
      const notesInput = document.getElementById('reportNotes');
      const submitButton = form.querySelector('button[type="submit"]');

      const area = areaInput.value.trim();
      const status = statusInput.value;
      const notes = notesInput.value.trim();

      if (!area) {
        GridWatchAuth.showToast('Please enter the area or neighbourhood.', 'error');
        areaInput.focus();
        return;
      }

      if (!status) {
        GridWatchAuth.showToast('Please choose a power status.', 'error');
        statusInput.focus();
        return;
      }

      submitButton.disabled = true;
      submitButton.textContent = 'Posting...';

      try {
        await GridWatchAPI.addReport({
          area,
          status,
          notes,
          authorId: state.user.id
        });

        GridWatchAuth.showToast('Your report has been posted to the live feed.', 'success');
        resetFilters();
        await refreshFeed();
        await buildAreaSummary(state.user, area);
        await loadHeroMetrics();
        form.reset();
        document.getElementById('reportArea').value = area;
      } catch (error) {
        GridWatchAuth.showToast(error.message || 'Unable to post your report.', 'error');
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Post report';
      }
    });
  }

  function getFilteredReports() {
    const search = state.filters.search.trim().toLowerCase();
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;

    const filtered = state.reports.filter((report) => {
      const area = String(report.area || '').toLowerCase();
      const notes = String(report.notes || '').toLowerCase();
      const matchesSearch = !search || area.includes(search) || notes.includes(search);
      const matchesStatus = state.filters.status === 'all' || report.status === state.filters.status;
      const matchesRecency = state.filters.recency !== 'last24'
        || (now - new Date(report.createdAt).getTime()) <= oneDay;

      return matchesSearch && matchesStatus && matchesRecency;
    });

    return filtered.sort((a, b) => {
      const difference = new Date(b.createdAt) - new Date(a.createdAt);
      return state.filters.recency === 'oldest' ? -difference : difference;
    });
  }

  function reportCard(report) {
    const meta = statusMeta(report.status);
    const upvotes = Array.isArray(report.upvotes) ? report.upvotes : [];
    const hasVoted = state.user ? upvotes.includes(state.user.id) : false;
    const relative = GridWatchAPI.formatRelativeTime(report.createdAt);
    const absolute = GridWatchAPI.formatDateTime(report.createdAt);
    const reportId = escape(report.id);

    const confirmControl = state.user
      ? `
        <button class="btn btn-outline btn-sm upvote-button" type="button" data-upvote-id="${reportId}" aria-pressed="${hasVoted}" ${hasVoted ? 'disabled' : ''}>
          <span class="vote-arrow" aria-hidden="true">▲</span>
          ${hasVoted ? 'Confirmed' : 'Confirm'}
          <span class="vote-count">${upvotes.length}</span>
        </button>
      `
      : `
        <a class="btn btn-outline btn-sm" href="./login.html?next=index.html">
          <span class="vote-arrow" aria-hidden="true">▲</span>
          Confirm
          <span class="vote-count">${upvotes.length}</span>
        </a>
      `;

    return `
      <article class="report-card ${meta.cardClass}">
        <div class="report-top">
          <div class="report-summary">
            <h3 class="report-area">${escape(report.area)}</h3>
            <p class="report-meta">Reported by ${escape(report.authorName || 'Community member')}</p>
          </div>
          <span class="badge ${meta.badgeClass}"><span class="dot"></span>${escape(meta.label)}</span>
        </div>
        ${report.notes ? `<p class="report-notes">${escape(report.notes)}</p>` : ''}
        <div class="report-footer">
          ${confirmControl}
          ${report.verified ? '<span class="badge badge-verified"><span aria-hidden="true">✓</span> Verified by Admin</span>' : ''}
          <time class="report-time" datetime="${escape(report.createdAt)}" title="${escape(absolute)}">${escape(relative)}</time>
        </div>
      </article>
    `;
  }

  function renderFeed() {
    const list = document.getElementById('feedList');
    const count = document.getElementById('feedResultsCount');
    if (!list) return;

    const filtered = getFilteredReports();

    if (count) {
      const total = state.reports.length;
      count.textContent = filtered.length === total
        ? `Showing ${total} ${total === 1 ? 'report' : 'reports'}`
        : `Showing ${filtered.length} of ${total} reports`;
    }

    if (!filtered.length) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.8"/>
              <path d="m16 16 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
            </svg>
          </div>
          <h3>No reports match your filters</h3>
          <p>Try a different area, status, or time range.</p>
          <button class="btn btn-outline btn-sm" type="button" data-reset-filters>Reset filters</button>
        </div>
      `;
      return;
    }

    list.innerHTML = filtered.map(reportCard).join('');
  }

  async function refreshFeed() {
    state.reports = await GridWatchAPI.getReports();
    renderFeed();
  }

  function attachFilterListeners() {
    const searchInput = document.getElementById('feedSearch');
    const statusFilter = document.getElementById('feedStatusFilter');
    const recencyFilter = document.getElementById('feedRecencyFilter');
    const clearButton = document.getElementById('feedClearFilters');

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(() => {
          state.filters.search = searchInput.value;
          renderFeed();
        }, 120);
      });
    }

    if (statusFilter) {
      statusFilter.addEventListener('change', () => {
        state.filters.status = statusFilter.value;
        renderFeed();
      });
    }

    if (recencyFilter) {
      recencyFilter.addEventListener('change', () => {
        state.filters.recency = recencyFilter.value;
        renderFeed();
      });
    }

    if (clearButton) {
      clearButton.addEventListener('click', resetFilters);
    }

    const feedList = document.getElementById('feedList');
    if (feedList) {
      feedList.addEventListener('click', async (event) => {
        const resetButton = event.target.closest('[data-reset-filters]');
        if (resetButton) {
          resetFilters();
          return;
        }

        const upvoteButton = event.target.closest('[data-upvote-id]');
        if (!upvoteButton || !state.user) return;

        upvoteButton.disabled = true;

        try {
          const result = await GridWatchAPI.upvoteReport(upvoteButton.dataset.upvoteId, state.user.id);
          GridWatchAuth.showToast(
            result.added ? 'Report confirmed. Thanks for helping the community.' : 'You already confirmed this report.',
            result.added ? 'success' : 'info'
          );
          await refreshFeed();
          await updateAreaSummary();
        } catch (error) {
          GridWatchAuth.showToast(error.message || 'Unable to confirm this report.', 'error');
          upvoteButton.disabled = false;
        }
      });
    }
  }

  function resetFilters() {
    state.filters = { search: '', status: 'all', recency: 'newest' };
    const searchInput = document.getElementById('feedSearch');
    const statusFilter = document.getElementById('feedStatusFilter');
    const recencyFilter = document.getElementById('feedRecencyFilter');
    if (searchInput) searchInput.value = '';
    if (statusFilter) statusFilter.value = 'all';
    if (recencyFilter) recencyFilter.value = 'newest';
    renderFeed();
  }

  async function buildAreaSummary(user, preferredArea) {
    const select = document.getElementById('areaSummarySelect');
    if (!select) return;

    const areas = await GridWatchAPI.getAreas();
    let chosen = preferredArea || (user && user.neighborhood) || select.value || 'East Legon';

    if (!areas.includes(chosen)) areas.push(chosen);
    const uniqueAreas = [...new Set(areas)].sort((a, b) => a.localeCompare(b));

    select.innerHTML = uniqueAreas
      .map((area) => `<option value="${escape(area)}">${escape(area)}</option>`)
      .join('');

    if (!uniqueAreas.includes(chosen)) chosen = uniqueAreas[0];
    select.value = chosen;
    await updateAreaSummary();
  }

  async function updateAreaSummary() {
    const select = document.getElementById('areaSummarySelect');
    const content = document.getElementById('areaSummaryContent');
    if (!select || !content) return;

    const area = select.value;
    if (!area) return;

    try {
      const summary = await GridWatchAPI.getAreaSummary(area);
      const dominantMeta = summary.dominantKey ? GridWatchAPI.STATUS[summary.dominantKey] : null;
      const dominantBadge = dominantMeta
        ? `<span class="badge ${dominantMeta.badgeClass}"><span class="dot"></span>${escape(dominantMeta.label)}</span>`
        : '<span class="badge badge-neutral">No recent reports</span>';

      const latestText = summary.latestAt
        ? `Latest report ${escape(GridWatchAPI.formatRelativeTime(summary.latestAt))}.`
        : 'No reports in the last 24 hours.';

      content.innerHTML = `
        <div class="summary-grid">
          <div class="summary-stat">
            <strong>${summary.totalRecent}</strong>
            <span>Reports · 24h</span>
          </div>
          <div class="summary-stat">
            <strong>${summary.activeOutages}</strong>
            <span>Active outage alerts</span>
          </div>
        </div>
        <div class="summary-dominant">
          <span>Dominant status</span>
          ${dominantBadge}
        </div>
        <p class="summary-note">${latestText}</p>
      `;
    } catch (error) {
      content.innerHTML = '<p class="muted">Unable to load the area summary.</p>';
    }
  }

  async function loadAdvisories() {
    const list = document.getElementById('advisoryList');
    if (!list) return;

    try {
      const advisories = await GridWatchAPI.getOfficialAdvisories(3);
      if (!advisories.length) {
        list.innerHTML = '<p class="muted">No official advisories have been published yet.</p>';
        return;
      }

      list.innerHTML = advisories.map((advisory) => `
        <article class="advisory-item">
          <span class="badge badge-category">${escape(advisory.category)}</span>
          <h3>${escape(advisory.title)}</h3>
          <p>${escape(excerpt(advisory.content, 130))}</p>
        </article>
      `).join('');
    } catch (error) {
      list.innerHTML = '<p class="muted">Unable to load official advisories.</p>';
    }
  }

  async function loadHeroMetrics() {
    try {
      const metrics = await GridWatchAPI.getMetrics();
      const reports = document.getElementById('heroReports');
      const outages = document.getElementById('heroOutages');
      const users = document.getElementById('heroUsers');
      if (reports) reports.textContent = metrics.totalReports;
      if (outages) outages.textContent = metrics.activeOutageAreas;
      if (users) users.textContent = metrics.registeredUsers;
    } catch (error) {
      console.error('Unable to load community metrics.', error);
    }
  }

  async function init() {
    try {
      await GridWatchAPI.init();
      state.user = await GridWatchAuth.getCurrentUser();
      renderComposer();
      attachFilterListeners();

      const summarySelect = document.getElementById('areaSummarySelect');
      if (summarySelect) {
        summarySelect.addEventListener('change', updateAreaSummary);
      }

      await Promise.all([
        refreshFeed(),
        buildAreaSummary(state.user),
        loadAdvisories(),
        loadHeroMetrics()
      ]);
    } catch (error) {
      console.error('Unable to initialise the feed.', error);
      GridWatchAuth.showToast('Unable to load live data. Please refresh the page.', 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
