(function () {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('api');
  if (fromQuery) {
    window.GRIDWATCH_API_URL = fromQuery.replace(/\/+$/, '');
    try { window.localStorage.setItem('gridwatch-api-url', window.GRIDWATCH_API_URL); } catch (_e) {}
  }
  const saved = !window.GRIDWATCH_API_URL && (function () { try { return window.localStorage.getItem('gridwatch-api-url'); } catch (_e) { return ''; } })();
  const isLocal = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
  // Set this to your deployed Render backend URL for GitHub Pages:
  const DEPLOYED_API_URL = 'https://gridwatch-gh-backend-1.onrender.com/api';
  window.GRIDWATCH_API_URL = window.GRIDWATCH_API_URL || saved || (isLocal ? 'http://127.0.0.1:3001/api' : DEPLOYED_API_URL);
})();
