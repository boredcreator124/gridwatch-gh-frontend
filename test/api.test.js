const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const apiSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'api.js'), 'utf8');

function createGridApi(responseForRequest) {
  const calls = [];
  const values = new Map();
  const window = {
    GRIDWATCH_API_URL: 'https://gridwatch.example/api',
    localStorage: {
      getItem: (key) => values.has(key) ? values.get(key) : null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key)
    },
    fetch: async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true,
        status: 200,
        json: async () => responseForRequest(url, options)
      };
    }
  };
  vm.runInNewContext(apiSource, { window, Map, URLSearchParams, console });
  return { api: window.GridApi, calls };
}

test('report feed and moderation functions call the PostgreSQL-backed API routes', async () => {
  const { api, calls } = createGridApi(() => []);
  await api.getReports({ since: '2026-12-20T00:00:00.000Z' });
  await api.addReport({ area: 'Madina', status: 'Outage', notes: '', duration: '' });
  await api.confirmReport('12');
  await api.verifyReport('12');
  await api.deleteReport('12');
  await api.getAreaSummary('East Legon');

  assert.deepEqual(calls.map((call) => [call.options.method, call.url]), [
    ['GET', 'https://gridwatch.example/api/reports?since=2026-12-20T00%3A00%3A00.000Z'],
    ['POST', 'https://gridwatch.example/api/reports'],
    ['POST', 'https://gridwatch.example/api/reports/12/confirm'],
    ['PUT', 'https://gridwatch.example/api/reports/12/verify'],
    ['DELETE', 'https://gridwatch.example/api/reports/12'],
    ['GET', 'https://gridwatch.example/api/areas/East%20Legon/summary']
  ]);
  assert.equal(JSON.parse(calls[1].options.body).area, 'Madina');
});

test('tips, bookmarks, advisories, and admin metrics call their API routes', async () => {
  const { api, calls } = createGridApi(() => []);
  await api.getTips({ category: 'Safety', search: 'surge' });
  await api.getTips({ bookmarked: true });
  await api.toggleSavedTip('3');
  await api.getAdvisories();
  await api.addAdvisory({ area: '', message: 'Safety update' });
  await api.updateAdvisory('4', { area: 'Madina', message: 'Updated' });
  await api.deleteAdvisory('4');
  await api.getAdminMetrics();

  assert.deepEqual(calls.map((call) => [call.options.method, call.url]), [
    ['GET', 'https://gridwatch.example/api/tips?category=Safety&search=surge'],
    ['GET', 'https://gridwatch.example/api/tips?bookmarked=true'],
    ['POST', 'https://gridwatch.example/api/tips/3/bookmark'],
    ['GET', 'https://gridwatch.example/api/advisories'],
    ['POST', 'https://gridwatch.example/api/advisories'],
    ['PUT', 'https://gridwatch.example/api/advisories/4'],
    ['DELETE', 'https://gridwatch.example/api/advisories/4'],
    ['GET', 'https://gridwatch.example/api/admin/metrics']
  ]);
  assert.equal(JSON.parse(calls[4].options.body).area, '');
});

test('login stores the session and subsequent requests send its bearer token', async () => {
  const user = { id: '7', name: 'Test User', role: 'user' };
  const { api, calls } = createGridApi((url) => {
    if (url.endsWith('/auth/login')) return { user, token: 'test-token' };
    if (url.endsWith('/auth/me')) return { user };
    return { message: 'ok' };
  });

  await api.signIn('sample-user', 'test-password');
  await api.restoreSession();
  await api.updateProfile({ name: 'Test User', area: 'Madina', backup: 'Solar' });
  await api.signOut();

  assert.equal(calls[1].options.headers.Authorization, 'Bearer test-token');
  assert.equal(calls[2].options.headers.Authorization, 'Bearer test-token');
  assert.equal(calls[3].options.headers.Authorization, 'Bearer test-token');
  assert.equal(api.getCurrentUser(), null);
});
