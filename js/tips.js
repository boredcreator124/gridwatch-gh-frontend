(() => {
  const escape = (value) => GridWatchAPI.escapeHTML(value);

  const state = {
    user: null,
    tips: [],
    bookmarks: new Set(),
    category: 'All',
    search: ''
  };

  let searchTimer = null;

  function searchableText(tip) {
    return `${tip.title || ''} ${tip.content || ''} ${tip.category || ''}`.toLowerCase();
  }

  function visibleTips() {
    const query = state.search.trim().toLowerCase();
    return state.tips.filter((tip) => {
      const matchesCategory = state.category === 'All' || tip.category === state.category;
      const matchesSearch = !query || searchableText(tip).includes(query);
      return matchesCategory && matchesSearch;
    });
  }

  function renderCategoryChips() {
    const container = document.getElementById('tipCategoryFilters');
    if (!container) return;

    const categories = ['All', ...GridWatchAPI.TIP_CATEGORIES];
    container.innerHTML = categories.map((category) => {
      const count = category === 'All'
        ? state.tips.length
        : state.tips.filter((tip) => tip.category === category).length;
      const active = state.category === category;

      return `
        <button class="chip ${active ? 'active' : ''}" type="button" data-tip-category="${escape(category)}" aria-pressed="${active}">
          ${escape(category)}
          <span class="chip-count">${count}</span>
        </button>
      `;
    }).join('');
  }

  function tipCard(tip) {
    const bookmarked = state.bookmarks.has(tip.id);
    const tipId = escape(tip.id);

    return `
      <article class="tip-card">
        <div class="tip-card-top">
          <span class="badge badge-category">${escape(tip.category)}</span>
          ${tip.official
            ? '<span class="badge badge-official">Official</span>'
            : '<span class="badge badge-neutral">Community</span>'}
        </div>
        <h3>${escape(tip.title)}</h3>
        <p class="tip-content">${escape(tip.content)}</p>
        <div class="tip-footer">
          <span class="tip-meta">By ${escape(tip.authorName || 'GRIDWATCH community')} · ${escape(GridWatchAPI.formatRelativeTime(tip.updatedAt || tip.createdAt))}</span>
          <button class="btn ${bookmarked ? 'btn-bookmarked' : 'btn-outline'} btn-sm bookmark-button" type="button" data-bookmark-id="${tipId}" aria-pressed="${bookmarked}">
            <span aria-hidden="true">${bookmarked ? '★' : '☆'}</span>
            ${bookmarked ? 'Bookmarked' : 'Bookmark'}
          </button>
        </div>
      </article>
    `;
  }

  function renderTips() {
    const grid = document.getElementById('tipGrid');
    const count = document.getElementById('tipsResultsCount');
    if (!grid) return;

    const tips = visibleTips();

    if (count) {
      count.textContent = tips.length === state.tips.length
        ? `Showing ${tips.length} ${tips.length === 1 ? 'guide' : 'guides'}`
        : `Showing ${tips.length} of ${state.tips.length} guides`;
    }

    if (!tips.length) {
      grid.innerHTML = `
        <div class="empty-state empty-state-wide">
          <div class="empty-state-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13l-7-3.5L5 20V4.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
            </svg>
          </div>
          <h3>No guides found</h3>
          <p>Try another category or a different search term.</p>
          <button class="btn btn-outline btn-sm" type="button" data-reset-tip-filters>Reset filters</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = tips.map(tipCard).join('');
  }

  function attachListeners() {
    const searchInput = document.getElementById('tipSearch');
    const categoryFilters = document.getElementById('tipCategoryFilters');
    const grid = document.getElementById('tipGrid');

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(() => {
          state.search = searchInput.value;
          renderTips();
        }, 120);
      });
    }

    if (categoryFilters) {
      categoryFilters.addEventListener('click', (event) => {
        const button = event.target.closest('[data-tip-category]');
        if (!button) return;
        state.category = button.dataset.tipCategory;
        renderCategoryChips();
        renderTips();
      });
    }

    if (grid) {
      grid.addEventListener('click', async (event) => {
        const resetButton = event.target.closest('[data-reset-tip-filters]');
        if (resetButton) {
          state.category = 'All';
          state.search = '';
          const input = document.getElementById('tipSearch');
          if (input) input.value = '';
          renderCategoryChips();
          renderTips();
          return;
        }

        const bookmarkButton = event.target.closest('[data-bookmark-id]');
        if (!bookmarkButton) return;

        if (!state.user) {
          GridWatchAuth.showToast('Please log in to bookmark safety tips.', 'warning');
          window.setTimeout(() => {
            window.location.href = './login.html?next=tips.html';
          }, 900);
          return;
        }

        bookmarkButton.disabled = true;

        try {
          const result = await GridWatchAPI.toggleBookmark(state.user.id, bookmarkButton.dataset.bookmarkId);
          if (result.bookmarked) {
            state.bookmarks.add(bookmarkButton.dataset.bookmarkId);
          } else {
            state.bookmarks.delete(bookmarkButton.dataset.bookmarkId);
          }
          GridWatchAuth.showToast(
            result.bookmarked ? 'Guide bookmarked. Find it on your profile.' : 'Bookmark removed.',
            'success'
          );
          renderTips();
        } catch (error) {
          GridWatchAuth.showToast(error.message || 'Unable to update your bookmark.', 'error');
          bookmarkButton.disabled = false;
        }
      });
    }
  }

  async function init() {
    try {
      await GridWatchAPI.init();
      state.user = await GridWatchAuth.getCurrentUser();
      state.tips = await GridWatchAPI.getTips();
      state.bookmarks = new Set(state.user ? await GridWatchAPI.getBookmarkIds(state.user.id) : []);

      attachListeners();
      renderCategoryChips();
      renderTips();
    } catch (error) {
      console.error('Unable to initialise the tips hub.', error);
      GridWatchAuth.showToast('Unable to load safety guides. Please refresh the page.', 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
