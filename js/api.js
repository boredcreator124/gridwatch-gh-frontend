// Local account and community data helpers. Replace localStorage calls with fetch(API_URL) when a backend is ready.
(function () {
  const KEYS = {
    reports: "gridwatch-reports",
    users: "gridwatch-users",
    session: "gridwatch-session",
    advisories: "gridwatch-advisories"
  };

  const AREAS = ["Haatso", "East Legon", "Madina", "Kumasi"];
  const TIPS = [
    { id: "tip-surge", category: "Safety", title: "Protect electronics from surges", text: "Unplug sensitive devices during an outage and wait a short time after power returns before reconnecting them." },
    { id: "tip-generator", category: "Safety", title: "Use generators outdoors", text: "Keep fuel-powered generators outside and far from doors or windows to reduce the risk of carbon monoxide poisoning." },
    { id: "tip-emergency", category: "Outage preparation", title: "Keep essentials ready", text: "Keep a charged torch, power bank, and emergency contact numbers where household members can find them." },
    { id: "tip-fridge", category: "Outage preparation", title: "Keep the fridge closed", text: "During an outage, limit opening the refrigerator and freezer to help food stay cold for longer." },
    { id: "tip-switch", category: "Energy saving", title: "Switch off unused appliances", text: "Turn off lights and appliances that are not in use, especially before leaving home." },
    { id: "tip-efficient", category: "Energy saving", title: "Choose efficient lighting", text: "Use energy-efficient bulbs and make the most of daylight when it is available." }
  ];

  // Keep the one shared HTML-escaping helper for every value inserted into rendered markup.
  function escapeText(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return entities[character];
    });
  }

  function readList(key) {
    const saved = window.localStorage.getItem(key);
    return saved ? JSON.parse(saved) : null;
  }

  function writeList(key, value) {
    window.localStorage.setItem(key, JSON.stringify(value));
  }

  function makeId(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function seedInitialData() {
    const accounts = [
      {
        previousEmail: "admin@gridwatch.gh",
        user: { id: "site-admin", username: "admin", name: "Admin", email: "admin@gridwatch.gh", password: "admin123", area: "East Legon", backup: "Solar", role: "admin", savedTips: [], credentialsVersion: 1 }
      }
    ];
    let users = readList(KEYS.users) || [];
    const changedIds = {};
    const removedIds = users.filter(function (user) {
      return user.id === "test-user" || user.id === "demo-user" || user.email === "user@gridwatch.gh";
    }).map(function (user) {
      return user.id;
    });
    const remainingUsers = users.filter(function (user) {
      return !removedIds.includes(user.id);
    });
    let usersChanged = removedIds.length > 0;
    users = remainingUsers;

    accounts.forEach(function (accountEntry) {
      const account = accountEntry.user;
      const existing = users.find(function (user) {
        return user.id === account.id || user.email.toLowerCase() === accountEntry.previousEmail;
      });
      if (!existing) {
        users.push(account);
        usersChanged = true;
      } else if (existing.credentialsVersion !== account.credentialsVersion) {
        const oldId = existing.id;
        const savedProfile = {
          area: existing.area || account.area,
          backup: existing.backup || account.backup,
          savedTips: existing.savedTips || []
        };
        Object.assign(existing, account, savedProfile);
        if (oldId !== account.id) changedIds[oldId] = account.id;
        usersChanged = true;
      }
    });

    if (usersChanged || !window.localStorage.getItem(KEYS.users)) {
      writeList(KEYS.users, users);
    }

    const currentSession = window.localStorage.getItem(KEYS.session);
    if (removedIds.includes(currentSession)) window.localStorage.removeItem(KEYS.session);

    if (Object.keys(changedIds).length > 0) {
      const sessionId = window.localStorage.getItem(KEYS.session);
      if (changedIds[sessionId]) window.localStorage.setItem(KEYS.session, changedIds[sessionId]);
    }

    const savedReports = readList(KEYS.reports);
    if (savedReports && (removedIds.length > 0 || Object.keys(changedIds).length > 0)) {
      savedReports.forEach(function (report) {
        if (removedIds.includes(report.userId)) {
          report.userId = "community-member";
          report.userName = "Community member";
        }
        if (changedIds[report.userId]) report.userId = changedIds[report.userId];
        report.confirmations = report.confirmations
          .filter(function (userId) { return !removedIds.includes(userId); })
          .map(function (userId) { return changedIds[userId] || userId; });
      });
      writeList(KEYS.reports, savedReports);
    }

    if (!readList(KEYS.reports)) {
      const now = Date.now();
      writeList(KEYS.reports, [
        { id: "report-haatso", area: "Haatso", status: "Outage", notes: "Power went off across the street.", duration: "Since 2:30 pm", createdAt: new Date(now - 22 * 60000).toISOString(), userId: "community-member", userName: "Community member", verified: true, confirmations: [] },
        { id: "report-east-legon", area: "East Legon", status: "Low Voltage / Fluctuating", notes: "Voltage has been dipping this afternoon.", duration: "About 30 minutes", createdAt: new Date(now - 55 * 60000).toISOString(), userId: "community-member", userName: "Community member", verified: false, confirmations: [] },
        { id: "report-madina", area: "Madina", status: "Power On", notes: "Power is back in my area.", duration: "", createdAt: new Date(now - 2 * 3600000).toISOString(), userId: "community-member", userName: "Community member", verified: false, confirmations: ["site-admin"] },
        { id: "report-kumasi", area: "Kumasi", status: "Outage", notes: "Still waiting for power to return.", duration: "Around one hour", createdAt: new Date(now - 4 * 3600000).toISOString(), userId: "site-admin", userName: "Admin", verified: false, confirmations: [] }
      ]);
    }

    if (!readList(KEYS.advisories)) {
      writeList(KEYS.advisories, []);
    }
  }

  function getUsers() {
    seedInitialData();
    return readList(KEYS.users) || [];
  }

  function getCurrentUser() {
    seedInitialData();
    const userId = window.localStorage.getItem(KEYS.session);
    return getUsers().find(function (user) { return user.id === userId; }) || null;
  }

  function saveUser(updatedUser) {
    const users = getUsers().map(function (user) {
      return user.id === updatedUser.id ? updatedUser : user;
    });
    writeList(KEYS.users, users);
    return updatedUser;
  }

  function getReports() {
    seedInitialData();
    return readList(KEYS.reports) || [];
  }

  async function addReport(details) {
    const user = getCurrentUser();
    if (!user) throw new Error("Please log in before posting a report.");
    const reports = getReports();
    reports.unshift({
      id: makeId("report"),
      area: details.area.trim(),
      status: details.status,
      notes: details.notes.trim(),
      duration: details.duration.trim(),
      createdAt: new Date().toISOString(),
      userId: user.id,
      userName: user.name,
      verified: false,
      confirmations: []
    });
    writeList(KEYS.reports, reports);
  }

  async function confirmReport(reportId) {
    const user = getCurrentUser();
    if (!user) throw new Error("Please log in to confirm a report.");
    const reports = getReports().map(function (report) {
      if (report.id === reportId && !report.confirmations.includes(user.id)) {
        report.confirmations.push(user.id);
      }
      return report;
    });
    writeList(KEYS.reports, reports);
  }

  async function getTips() {
    return TIPS.slice();
  }

  async function toggleSavedTip(tipId) {
    const user = getCurrentUser();
    if (!user) throw new Error("Please log in to save tips.");
    const savedTips = user.savedTips || [];
    user.savedTips = savedTips.includes(tipId)
      ? savedTips.filter(function (savedId) { return savedId !== tipId; })
      : savedTips.concat(tipId);
    saveUser(user);
  }

  async function updateProfile(profile) {
    const user = getCurrentUser();
    if (!user) throw new Error("Please log in to update your profile.");
    user.name = profile.name.trim();
    user.area = profile.area.trim();
    user.backup = profile.backup;
    saveUser(user);
  }

  async function createAccount(details) {
    const users = getUsers();
    const duplicate = users.some(function (user) { return user.email.toLowerCase() === details.email.toLowerCase(); });
    if (duplicate) throw new Error("An account with that email already exists.");
    const user = {
      id: makeId("user"),
      name: details.name.trim(),
      email: details.email.trim().toLowerCase(),
      password: details.password,
      area: details.area.trim(),
      backup: details.backup,
      role: "user",
      savedTips: []
    };
    users.push(user);
    writeList(KEYS.users, users);
    window.localStorage.setItem(KEYS.session, user.id);
    return user;
  }

  async function signIn(email, password) {
    const identifier = email.trim().toLowerCase();
    const user = getUsers().find(function (entry) {
      const username = entry.username || entry.email;
      return (entry.email.toLowerCase() === identifier || username.toLowerCase() === identifier) && entry.password === password;
    });
    if (!user) throw new Error("Email or password is incorrect.");
    window.localStorage.setItem(KEYS.session, user.id);
    return user;
  }

  async function signOut() {
    window.localStorage.removeItem(KEYS.session);
  }

  async function verifyReport(reportId) {
    const reports = getReports().map(function (report) {
      if (report.id === reportId) report.verified = true;
      return report;
    });
    writeList(KEYS.reports, reports);
  }

  async function deleteReport(reportId) {
    writeList(KEYS.reports, getReports().filter(function (report) { return report.id !== reportId; }));
  }

  async function getAdvisories() {
    seedInitialData();
    return readList(KEYS.advisories) || [];
  }

  async function addAdvisory(details) {
    const advisories = await getAdvisories();
    advisories.unshift({
      id: makeId("advisory"),
      area: details.area.trim(),
      message: details.message.trim(),
      createdAt: new Date().toISOString()
    });
    writeList(KEYS.advisories, advisories);
  }

  window.escapeText = escapeText;
  window.GridApi = {
    areas: AREAS,
    addAdvisory: addAdvisory,
    addReport: addReport,
    confirmReport: confirmReport,
    createAccount: createAccount,
    deleteReport: deleteReport,
    getAdvisories: getAdvisories,
    getCurrentUser: getCurrentUser,
    getReports: getReports,
    getTips: getTips,
    signIn: signIn,
    signOut: signOut,
    toggleSavedTip: toggleSavedTip,
    updateProfile: updateProfile,
    verifyReport: verifyReport
  };
})();
