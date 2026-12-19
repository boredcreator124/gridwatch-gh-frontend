(() => {
  const escape = (value) => GridWatchAPI.escapeHTML(value);

  let currentUser = null;

  function excerpt(text, maxLength) {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (cleaned.length <= maxLength) return cleaned;
    return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
  }

  function renderIdentity(user) {
    const avatar = document.getElementById('profileAvatar');
    const name = document.getElementById('profileName');
    const email = document.getElementById('profileEmail');
    const role = document.getElementById('profileRole');

    if (avatar) avatar.textContent = GridWatchAuth.getInitials(user.fullName);
    if (name) name.textContent = user.fullName;
    if (email) email.textContent = user.email;
    if (role) {
      role.textContent = user.role === 'admin' ? 'Administrator' : 'Community member';
      role.className = `badge ${user.role === 'admin' ? 'badge-admin' : 'badge-role'}`;
    }
  }

  function fillForm(user) {
    const nameInput = document.getElementById('profileNameInput');
    const neighborhoodInput = document.getElementById('profileNeighborhood');
    const backupInput = document.getElementById('profileBackup');

    if (nameInput) nameInput.value = user.fullName || '';
    if (neighborhoodInput) neighborhoodInput.value = user.neighborhood || '';
    if (backupInput) backupInput.value = user.backupSetup || 'None';
  }

  async function renderDetails(user) {
    const container = document.getElementById('profileDetails');
    if (!container) return;

    const [reportCount, bookmarkIds] = await Promise.all([
      GridWatchAPI.getUserReportCount(user.id),
      GridWatchAPI.getBookmarkIds(user.id)
    ]);

    container.innerHTML = `
      <div class="meta-row">
        <span>Neighbourhood</span>
        <strong>${escape(user.neighborhood || 'Not set')}</strong>
      </div>
      <div class="meta-row">
        <span>Backup setup</span>
        <strong>${escape(user.backupSetup || 'None')}</strong>
      </div>
      <div class="meta-row">
        <span>Member since</span>
        <strong>${escape(GridWatchAPI.formatDate(user.createdAt))}</strong>
      </div>
      <div class="meta-row">
        <span>Reports posted</span>
        <strong>${reportCount}</strong>
      </div>
      <div class="meta-row">
        <span>Bookmarked tips</span>
        <strong>${bookmarkIds.length}</strong>
      </div>
    `;
  }

  async function renderBookmarks(user) {
    const container = document.getElementById('bookmarkedTips');
    if (!container) return;

    const tips = await GridWatchAPI.getBookmarkedTips(user.id);

    if (!tips.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13l-7-3.5L5 20V4.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
            </svg>
          </div>
          <h3>No bookmarked tips yet</h3>
          <p>Save useful safety and energy-saving guides from the tips hub to find them here quickly.</p>
          <a class="btn btn-primary btn-sm" href="./tips.html">Browse safety tips</a>
        </div>
      `;
      return;
    }

    container.innerHTML = tips.map((tip) => `
      <article class="bookmark-item">
        <div class="bookmark-main">
          <span class="badge badge-category">${escape(tip.category)}</span>
          <h3>${escape(tip.title)}</h3>
          <p>${escape(excerpt(tip.content, 170))}</p>
        </div>
        <div class="bookmark-actions">
          <a class="btn btn-outline btn-sm" href="./tips.html">Open tips hub</a>
          <button class="btn btn-ghost btn-sm" type="button" data-remove-bookmark="${escape(tip.id)}">Remove</button>
        </div>
      </article>
    `).join('');
  }

  function setupForm(user) {
    const form = document.getElementById('profileForm');
    if (!form) return;

    const errorBox = document.getElementById('profileFormError');
    const submitButton = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      GridWatchAuth.showFormError(errorBox, '');

      const fullName = document.getElementById('profileNameInput').value.trim();
      const neighborhood = document.getElementById('profileNeighborhood').value.trim();
      const backupSetup = document.getElementById('profileBackup').value;

      if (fullName.length < 2) {
        GridWatchAuth.showFormError(errorBox, 'Please enter your full name.');
        return;
      }

      if (!neighborhood) {
        GridWatchAuth.showFormError(errorBox, 'Please enter your neighbourhood.');
        return;
      }

      submitButton.disabled = true;
      submitButton.textContent = 'Saving...';

      try {
        const updated = await GridWatchAPI.updateUser(user.id, {
          fullName,
          neighborhood,
          backupSetup
        });

        currentUser = updated;
        renderIdentity(updated);
        fillForm(updated);
        await renderDetails(updated);
        await renderBookmarks(updated);
        GridWatchAuth.renderNavbar(updated);
        GridWatchAuth.showToast('Your profile has been updated.', 'success');
      } catch (error) {
        GridWatchAuth.showFormError(errorBox, error.message || 'Unable to update your profile.');
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Save changes';
      }
    });
  }

  function setupBookmarkActions() {
    const container = document.getElementById('bookmarkedTips');
    if (!container) return;

    container.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-remove-bookmark]');
      if (!button || !currentUser) return;

      button.disabled = true;

      try {
        await GridWatchAPI.toggleBookmark(currentUser.id, button.dataset.removeBookmark);
        GridWatchAuth.showToast('Bookmark removed.', 'success');
        await renderBookmarks(currentUser);
        await renderDetails(currentUser);
      } catch (error) {
        GridWatchAuth.showToast(error.message || 'Unable to remove the bookmark.', 'error');
        button.disabled = false;
      }
    });
  }

  async function init() {
    const user = await GridWatchAuth.requireAuth('profile.html');
    if (!user) return;

    currentUser = user;

    try {
      renderIdentity(user);
      fillForm(user);
      setupForm(user);
      setupBookmarkActions();
      await Promise.all([
        renderDetails(user),
        renderBookmarks(user)
      ]);

      const loading = document.getElementById('profileLoading');
      const content = document.getElementById('profileContent');
      if (loading) loading.hidden = true;
      if (content) content.hidden = false;
    } catch (error) {
      console.error('Unable to initialise the profile page.', error);
      GridWatchAuth.showToast('Unable to load your profile. Please refresh the page.', 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
