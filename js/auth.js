const GridWatchAuth = (() => {
  const SESSION_KEY = 'gridwatch_session_v1';
  let cachedUser = null;

  function escape(value) {
    return GridWatchAPI.escapeHTML(value);
  }

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return `${first}${last}`.toUpperCase();
  }

  function getFirstName(name) {
    return String(name || '').trim().split(/\s+/)[0] || 'there';
  }

  function getSafeNext(defaultPage) {
    const allowed = ['index.html', 'profile.html', 'tips.html', 'admin.html'];
    try {
      const next = new URLSearchParams(window.location.search).get('next');
      if (next && allowed.includes(next)) return `./${next}`;
    } catch (error) {
      return defaultPage;
    }
    return defaultPage;
  }

  function setSession(user) {
    cachedUser = user;
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      userId: user.id,
      role: user.role,
      at: new Date().toISOString()
    }));
  }

  function clearSession() {
    cachedUser = null;
    localStorage.removeItem(SESSION_KEY);
  }

  async function getCurrentUser() {
    await GridWatchAPI.init();
    let session = null;
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      session = raw ? JSON.parse(raw) : null;
    } catch (error) {
      session = null;
    }

    if (!session || !session.userId) {
      cachedUser = null;
      return null;
    }

    const user = await GridWatchAPI.getUserById(session.userId);
    if (!user) {
      clearSession();
      return null;
    }

    cachedUser = user;
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      userId: user.id,
      role: user.role,
      at: session.at || new Date().toISOString()
    }));
    return user;
  }

  async function logout() {
    clearSession();
    showToast('You have been logged out.', 'success');
    window.setTimeout(() => {
      window.location.href = './index.html';
    }, 250);
  }

  function showToast(message, type) {
    let stack = document.getElementById('toastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'toastStack';
      stack.className = 'toast-stack';
      stack.setAttribute('aria-live', 'polite');
      stack.setAttribute('aria-atomic', 'false');
      document.body.appendChild(stack);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type || 'info'}`;
    toast.textContent = message;
    stack.appendChild(toast);

    window.setTimeout(() => {
      toast.classList.add('leaving');
      window.setTimeout(() => toast.remove(), 250);
    }, 3400);
  }

  function showFormError(element, message) {
    if (!element) return;
    element.textContent = message || '';
    element.hidden = !message;
  }

  function markActiveNav() {
    const page = document.body.dataset.page || '';
    document.querySelectorAll('.primary-nav [data-nav]').forEach((link) => {
      link.classList.toggle('active', link.dataset.nav === page);
    });
  }

  function renderNavbar(user) {
    const target = document.getElementById('navAuth');
    if (!target) return;

    if (!user) {
      target.innerHTML = `
        <a class="btn btn-ghost btn-sm" href="./login.html">Log in</a>
        <a class="btn btn-primary btn-sm" href="./register.html">Register</a>
      `;
    } else {
      target.innerHTML = `
        <a class="nav-link nav-profile" data-nav="profile" href="./profile.html" title="Open your profile">
          <span class="avatar avatar-xs" aria-hidden="true">${escape(getInitials(user.fullName))}</span>
          <span>Profile</span>
        </a>
        ${user.role === 'admin' ? '<a class="nav-link" data-nav="admin" href="./admin.html">Admin</a>' : ''}
        <button class="btn btn-outline-light btn-sm nav-logout" id="navLogout" type="button">Log out</button>
      `;

      const logoutButton = target.querySelector('#navLogout');
      if (logoutButton) logoutButton.addEventListener('click', logout);
    }

    markActiveNav();
  }

  function closeNav() {
    const nav = document.getElementById('primaryNav');
    const toggle = document.getElementById('navToggle');
    if (!nav || !toggle) return;
    nav.classList.remove('open');
    toggle.classList.remove('active');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation menu');
  }

  function initNavToggle() {
    const toggle = document.getElementById('navToggle');
    const nav = document.getElementById('primaryNav');
    if (!toggle || !nav) return;

    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.classList.toggle('active', isOpen);
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
    });

    nav.addEventListener('click', (event) => {
      if (event.target.closest('a') && window.matchMedia('(max-width: 860px)').matches) {
        closeNav();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeNav();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 860) closeNav();
    });
  }

  async function requireAuth(page) {
    const user = await getCurrentUser();
    if (!user) {
      const next = encodeURIComponent(page || 'profile.html');
      window.location.replace(`./login.html?next=${next}`);
      return null;
    }
    return user;
  }

  async function requireAdmin() {
    const user = await getCurrentUser();
    if (!user) {
      window.location.replace('./login.html?next=admin.html');
      return { user: null, denied: false };
    }
    return { user, denied: user.role !== 'admin' };
  }

  function populateAreaOptions() {
    document.querySelectorAll('datalist[data-area-options]').forEach((datalist) => {
      datalist.innerHTML = GridWatchAPI.AREAS
        .map((area) => `<option value="${escape(area)}"></option>`)
        .join('');
    });
  }

  function fillDemoLogin(button) {
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    const errorBox = document.getElementById('loginError');
    if (!emailInput || !passwordInput) return;

    emailInput.value = button.dataset.demoEmail || '';
    passwordInput.value = button.dataset.demoPassword || '';
    showFormError(errorBox, '');
    showToast('Demo credentials filled. Press Log in to continue.', 'info');
    const submit = document.querySelector('#loginForm button[type="submit"]');
    if (submit) submit.focus();
  }

  function initLoginPage() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    const errorBox = document.getElementById('loginError');
    const submitButton = form.querySelector('button[type="submit"]');

    document.querySelectorAll('[data-demo-email]').forEach((button) => {
      button.addEventListener('click', () => fillDemoLogin(button));
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(errorBox, '');

      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;

      if (!email || !password) {
        showFormError(errorBox, 'Please enter both your email and password.');
        return;
      }

      const originalLabel = submitButton ? submitButton.textContent : '';
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Logging in...';
      }

      try {
        const user = await GridWatchAPI.loginUser(email, password);
        setSession(user);
        showToast(`Welcome back, ${getFirstName(user.fullName)}.`, 'success');
        window.location.href = getSafeNext('./index.html');
      } catch (error) {
        showFormError(errorBox, error.message || 'Unable to log in.');
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = originalLabel;
        }
      }
    });
  }

  function initRegisterPage() {
    const form = document.getElementById('registerForm');
    if (!form) return;

    const errorBox = document.getElementById('registerError');
    const submitButton = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(errorBox, '');

      const fullName = document.getElementById('registerFullName').value.trim();
      const email = document.getElementById('registerEmail').value.trim();
      const password = document.getElementById('registerPassword').value;
      const neighborhood = document.getElementById('registerNeighborhood').value.trim();
      const backupSetup = document.getElementById('registerBackup').value;

      if (fullName.length < 2) {
        showFormError(errorBox, 'Please enter your full name.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showFormError(errorBox, 'Please enter a valid email address.');
        return;
      }
      if (password.length < 6) {
        showFormError(errorBox, 'Your password must be at least 6 characters.');
        return;
      }
      if (!neighborhood) {
        showFormError(errorBox, 'Please enter your city, suburb, or neighbourhood.');
        return;
      }

      const originalLabel = submitButton ? submitButton.textContent : '';
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Creating account...';
      }

      try {
        const user = await GridWatchAPI.registerUser({
          fullName,
          email,
          password,
          neighborhood,
          backupSetup
        });
        setSession(user);
        showToast(`Welcome to GRIDWATCH GH, ${getFirstName(user.fullName)}.`, 'success');
        window.location.href = getSafeNext('./profile.html');
      } catch (error) {
        showFormError(errorBox, error.message || 'Unable to create your account.');
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = originalLabel;
        }
      }
    });
  }

  async function init() {
    await GridWatchAPI.init();
    populateAreaOptions();
    initNavToggle();
    const user = await getCurrentUser();
    renderNavbar(user);

    if (document.getElementById('loginForm')) initLoginPage();
    if (document.getElementById('registerForm')) initRegisterPage();

    return user;
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    init,
    getCurrentUser,
    setSession,
    clearSession,
    logout,
    renderNavbar,
    showToast,
    showFormError,
    requireAuth,
    requireAdmin,
    getSafeNext,
    getInitials
  };
})();

window.GridWatchAuth = GridWatchAuth;
