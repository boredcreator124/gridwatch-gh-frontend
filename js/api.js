// GRIDWATCH community and account data is served by the backend API.
(function () {
  const KEYS = {
    token: "gridwatch-auth-token",
    currentUser: "gridwatch-current-user"
  };
  const API_BASE_URL = String(window.GRIDWATCH_API_URL || "http://127.0.0.1:3001/api").replace(/\/+$/, "");
  const AREAS = ["East Legon", "Madina", "Haatso", "Kumasi"];
  const memory = new Map();
  let useMemoryStorage = false;
  let storageWarningShown = false;

  function showStorageWarning() {
    if (storageWarningShown) return;
    storageWarningShown = true;
    console.warn("Browser storage is blocked; changes will only last for this page session.");
  }

  function getStorage() {
    if (!useMemoryStorage) {
      try {
        return window.localStorage;
      } catch (_error) {
        useMemoryStorage = true;
        showStorageWarning();
      }
    }

    return {
      getItem: function (key) { return memory.has(key) ? memory.get(key) : null; },
      setItem: function (key, value) { memory.set(key, String(value)); },
      removeItem: function (key) { memory.delete(key); }
    };
  }

  function escapeText(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return entities[character];
    });
  }

  function getStoredValue(key) {
    try {
      return getStorage().getItem(key);
    } catch (_error) {
      useMemoryStorage = true;
      showStorageWarning();
      return getStorage().getItem(key);
    }
  }

  function setStoredValue(key, value) {
    try {
      getStorage().setItem(key, value);
    } catch (_error) {
      useMemoryStorage = true;
      showStorageWarning();
      getStorage().setItem(key, value);
    }
  }

  function removeStoredValue(key) {
    try {
      getStorage().removeItem(key);
    } catch (_error) {
      useMemoryStorage = true;
      showStorageWarning();
      getStorage().removeItem(key);
    }
  }

  async function apiRequest(path, options) {
    const requestOptions = Object.assign({ method: "GET", credentials: "include" }, options || {});
    const headers = Object.assign({ Accept: "application/json" }, requestOptions.headers || {});
    const token = getStoredValue(KEYS.token);
    if (token) headers.Authorization = "Bearer " + token;
    if (requestOptions.body) headers["Content-Type"] = "application/json";

    let response;
    try {
      response = await window.fetch(API_BASE_URL + path, Object.assign({}, requestOptions, { headers: headers }));
    } catch (_error) {
      throw new Error("Cannot reach the GRIDWATCH backend. Start it with npm start and check the API URL.");
    }

    let result;
    try {
      result = await response.json();
    } catch (_error) {
      throw new Error("The GRIDWATCH backend returned an invalid response.");
    }
    if (!response.ok) {
      const error = new Error(result.error || "The GRIDWATCH request failed.");
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function getCurrentUser() {
    const stored = getStoredValue(KEYS.currentUser);
    return stored ? JSON.parse(stored) : null;
  }

  function saveCurrentUser(user) {
    setStoredValue(KEYS.currentUser, JSON.stringify(user));
    return user;
  }

  function saveSession(session) {
    if (!session || !session.token || !session.user) {
      throw new Error("The GRIDWATCH backend did not return a valid sign-in session.");
    }
    setStoredValue(KEYS.token, session.token);
    return saveCurrentUser(session.user);
  }

  function clearSession() {
    removeStoredValue(KEYS.token);
    removeStoredValue(KEYS.currentUser);
  }

  async function restoreSession() {
    const token = getStoredValue(KEYS.token);
    try {
      const result = await apiRequest("/auth/me");
      if (token) setStoredValue(KEYS.token, token);
      return saveCurrentUser(result.user);
    } catch (error) {
      if (error.status === 401) {
        clearSession();
        return null;
      }
      throw error;
    }
  }

  async function getReports(options) {
    const params = new URLSearchParams();
    if (options && options.since) params.set("since", options.since);
    const query = params.toString();
    return apiRequest("/reports" + (query ? "?" + query : ""));
  }

  async function getAreaSummary(area) {
    return apiRequest("/areas/" + encodeURIComponent(area) + "/summary");
  }

  async function addReport(details) {
    return apiRequest("/reports", {
      method: "POST",
      body: JSON.stringify(details)
    });
  }

  async function confirmReport(reportId) {
    return apiRequest("/reports/" + encodeURIComponent(reportId) + "/confirm", {
      method: "POST"
    });
  }

  async function getTips(options) {
    const params = new URLSearchParams();
    if (options && options.category) params.set("category", options.category);
    if (options && options.search) params.set("search", options.search);
    if (options && options.bookmarked) params.set("bookmarked", "true");
    const query = params.toString();
    return apiRequest("/tips" + (query ? "?" + query : ""));
  }

  async function toggleSavedTip(tipId) {
    return apiRequest("/tips/" + encodeURIComponent(tipId) + "/bookmark", {
      method: "POST"
    });
  }

  async function updateProfile(profile) {
    const result = await apiRequest("/users/me", {
      method: "PUT",
      body: JSON.stringify(profile)
    });
    return saveCurrentUser(result.user);
  }

  async function createAccount(details) {
    const result = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(details)
    });
    return saveSession(result);
  }

  async function signIn(identifier, password) {
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: identifier, password: password })
    });
    return saveSession(result);
  }

  async function signOut() {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } finally {
      clearSession();
    }
  }

  async function verifyReport(reportId) {
    return apiRequest("/reports/" + encodeURIComponent(reportId) + "/verify", {
      method: "PUT"
    });
  }

  async function deleteReport(reportId) {
    return apiRequest("/reports/" + encodeURIComponent(reportId), { method: "DELETE" });
  }

  async function getAdvisories() {
    return apiRequest("/advisories");
  }

  async function addAdvisory(details) {
    return apiRequest("/advisories", {
      method: "POST",
      body: JSON.stringify(details)
    });
  }

  async function updateAdvisory(advisoryId, details) {
    return apiRequest("/advisories/" + encodeURIComponent(advisoryId), {
      method: "PUT",
      body: JSON.stringify(details)
    });
  }

  async function deleteAdvisory(advisoryId) {
    return apiRequest("/advisories/" + encodeURIComponent(advisoryId), { method: "DELETE" });
  }

  async function getAdminMetrics() {
    return apiRequest("/admin/metrics");
  }

  window.escapeText = escapeText;
  window.GridApi = {
    areas: AREAS, addAdvisory: addAdvisory, addReport: addReport, confirmReport: confirmReport,
    createAccount: createAccount, deleteAdvisory: deleteAdvisory, deleteReport: deleteReport,
    getAdminMetrics: getAdminMetrics, getAdvisories: getAdvisories, getAreaSummary: getAreaSummary,
    getCurrentUser: getCurrentUser, getReports: getReports, getTips: getTips, restoreSession: restoreSession,
    signIn: signIn, signOut: signOut, toggleSavedTip: toggleSavedTip,
    updateAdvisory: updateAdvisory, updateProfile: updateProfile, verifyReport: verifyReport
  };
})();
