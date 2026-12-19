const API_BASE_URL = 'https://gridwatch-gh-api.onrender.com';

// TODO: Replace every localStorage-backed service method below with a fetch call against API_BASE_URL once the Node.js + PostgreSQL API is deployed.

const GridWatchAPI = (() => {
  const STORAGE_KEYS = {
    users: 'gridwatch_users_v1',
    reports: 'gridwatch_reports_v1',
    tips: 'gridwatch_tips_v1',
    bookmarks: 'gridwatch_bookmarks_v1',
    seeded: 'gridwatch_seed_v1',
    session: 'gridwatch_session_v1'
  };

  const SEED_VERSION = 'gridwatch-seed-2026-02';

  const AREAS = [
    'East Legon',
    'Madina',
    'Spintex',
    'Tema',
    'Kumasi',
    'Achimota',
    'Osu',
    'Labone',
    'Dansoman',
    'Adenta',
    'Airport Residential',
    'Takoradi',
    'Cape Coast',
    'Tamale',
    'Ho'
  ];

  const BACKUP_OPTIONS = ['Inverter', 'Solar', 'Power Bank', 'Generator', 'None'];

  const TIP_CATEGORIES = ['Surge Protection', 'Load Management', 'Battery Care', 'Generator Safety'];

  const STATUS = {
    on: {
      key: 'on',
      label: 'Power On',
      badgeClass: 'badge-on',
      cardClass: 'is-on'
    },
    outage: {
      key: 'outage',
      label: 'Outage',
      badgeClass: 'badge-outage',
      cardClass: 'is-outage'
    },
    low_voltage: {
      key: 'low_voltage',
      label: 'Low Voltage / Fluctuating',
      badgeClass: 'badge-low',
      cardClass: 'is-low'
    }
  };

  const DEMO_USERS = [
    {
      id: 'u_demo_ama',
      fullName: 'Ama Mensah',
      email: 'user@gridwatch.gh',
      password: 'password123',
      neighborhood: 'East Legon',
      backupSetup: 'Inverter',
      role: 'user'
    },
    {
      id: 'u_demo_admin',
      fullName: 'Kwame Boateng',
      email: 'admin@gridwatch.gh',
      password: 'admin123',
      neighborhood: 'Madina',
      backupSetup: 'Solar',
      role: 'admin'
    }
  ];

  let seedPromise = null;

  function uid(prefix) {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function escapeHTML(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function publicUser(user) {
    if (!user) return null;
    const { password, ...safe } = user;
    return { ...safe };
  }

  function normalizeEmail(value) {
    return String(value == null ? '' : value).trim().toLowerCase();
  }

  function normalizeArea(value) {
    const cleaned = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    if (!cleaned) return '';
    const canonical = AREAS.find((area) => area.toLowerCase() === cleaned.toLowerCase());
    return canonical || cleaned;
  }

  function minutesAgo(minutes) {
    return new Date(Date.now() - minutes * 60 * 1000).toISOString();
  }

  function daysAgo(days) {
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  }

  function buildSeedUsers() {
    return [
      {
        id: 'u_demo_ama',
        fullName: 'Ama Mensah',
        email: 'user@gridwatch.gh',
        password: 'password123',
        neighborhood: 'East Legon',
        backupSetup: 'Inverter',
        role: 'user',
        createdAt: daysAgo(94)
      },
      {
        id: 'u_demo_admin',
        fullName: 'Kwame Boateng',
        email: 'admin@gridwatch.gh',
        password: 'admin123',
        neighborhood: 'Madina',
        backupSetup: 'Solar',
        role: 'admin',
        createdAt: daysAgo(141)
      },
      {
        id: 'u_kojo_antwi',
        fullName: 'Kojo Antwi',
        email: 'kojo.antwi@example.com',
        password: 'password123',
        neighborhood: 'Spintex',
        backupSetup: 'Power Bank',
        role: 'user',
        createdAt: daysAgo(61)
      },
      {
        id: 'u_efua_owusu',
        fullName: 'Efua Owusu',
        email: 'efua.owusu@example.com',
        password: 'password123',
        neighborhood: 'Kumasi',
        backupSetup: 'Generator',
        role: 'user',
        createdAt: daysAgo(38)
      },
      {
        id: 'u_yaw_darko',
        fullName: 'Yaw Darko',
        email: 'yaw.darko@example.com',
        password: 'password123',
        neighborhood: 'Tema',
        backupSetup: 'None',
        role: 'user',
        createdAt: daysAgo(22)
      }
    ];
  }

  function buildSeedReports() {
    return [
      {
        id: 'r_001',
        area: 'East Legon',
        status: 'outage',
        notes: 'Transformer fault near the junction. ECG crew has been contacted; estimated 3 to 4 hours.',
        authorId: 'u_demo_ama',
        authorName: 'Ama Mensah',
        createdAt: minutesAgo(22),
        verified: true,
        verifiedAt: minutesAgo(18),
        upvotes: ['u_kojo_antwi', 'u_demo_admin']
      },
      {
        id: 'r_002',
        area: 'Madina',
        status: 'low_voltage',
        notes: 'Lights are dimming badly and the fridge compressor keeps clicking. Running essentials on inverter.',
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: minutesAgo(41),
        verified: false,
        verifiedAt: null,
        upvotes: ['u_demo_ama', 'u_efua_owusu']
      },
      {
        id: 'r_003',
        area: 'Spintex',
        status: 'outage',
        notes: 'Feeder trip affecting Baatsona and nearby streets. No restoration time announced yet.',
        authorId: 'u_kojo_antwi',
        authorName: 'Kojo Antwi',
        createdAt: minutesAgo(72),
        verified: true,
        verifiedAt: minutesAgo(55),
        upvotes: ['u_demo_ama', 'u_demo_admin', 'u_yaw_darko']
      },
      {
        id: 'r_004',
        area: 'East Legon',
        status: 'low_voltage',
        notes: 'Voltage is unstable and electronics keep restarting. Sensitive devices have been unplugged.',
        authorId: 'u_kojo_antwi',
        authorName: 'Kojo Antwi',
        createdAt: minutesAgo(110),
        verified: false,
        verifiedAt: null,
        upvotes: ['u_demo_admin']
      },
      {
        id: 'r_005',
        area: 'Tema',
        status: 'outage',
        notes: 'Maintenance work at the local substation. Estimated restoration around 9pm.',
        authorId: 'u_yaw_darko',
        authorName: 'Yaw Darko',
        createdAt: minutesAgo(180),
        verified: true,
        verifiedAt: minutesAgo(150),
        upvotes: ['u_kojo_antwi', 'u_demo_ama']
      },
      {
        id: 'r_006',
        area: 'Kumasi',
        status: 'on',
        notes: 'Power restored after a short trip. Voltage looks stable across the neighbourhood.',
        authorId: 'u_efua_owusu',
        authorName: 'Efua Owusu',
        createdAt: minutesAgo(260),
        verified: true,
        verifiedAt: minutesAgo(240),
        upvotes: ['u_demo_admin', 'u_kojo_antwi']
      },
      {
        id: 'r_007',
        area: 'Madina',
        status: 'outage',
        notes: 'Zongo Junction feeder is down. Several shops have closed and traffic lights are off.',
        authorId: 'u_demo_ama',
        authorName: 'Ama Mensah',
        createdAt: minutesAgo(300),
        verified: true,
        verifiedAt: minutesAgo(270),
        upvotes: ['u_demo_admin', 'u_yaw_darko', 'u_efua_owusu']
      },
      {
        id: 'r_008',
        area: 'Achimota',
        status: 'on',
        notes: 'Back on since 4:30pm. Voltage is normal and the area is quiet.',
        authorId: 'u_kojo_antwi',
        authorName: 'Kojo Antwi',
        createdAt: minutesAgo(420),
        verified: false,
        verifiedAt: null,
        upvotes: ['u_demo_ama']
      },
      {
        id: 'r_009',
        area: 'Adenta',
        status: 'low_voltage',
        notes: 'Frequent brownouts every few minutes. Router and TV have been switched off for safety.',
        authorId: 'u_efua_owusu',
        authorName: 'Efua Owusu',
        createdAt: minutesAgo(540),
        verified: false,
        verifiedAt: null,
        upvotes: ['u_demo_admin', 'u_demo_ama']
      },
      {
        id: 'r_010',
        area: 'Spintex',
        status: 'on',
        notes: 'Restored after the morning outage. Fridge and freezer are running again.',
        authorId: 'u_yaw_darko',
        authorName: 'Yaw Darko',
        createdAt: minutesAgo(660),
        verified: true,
        verifiedAt: minutesAgo(620),
        upvotes: ['u_kojo_antwi']
      },
      {
        id: 'r_011',
        area: 'Labone',
        status: 'on',
        notes: 'Stable power all afternoon. No flickering observed.',
        authorId: 'u_demo_ama',
        authorName: 'Ama Mensah',
        createdAt: minutesAgo(960),
        verified: false,
        verifiedAt: null,
        upvotes: []
      },
      {
        id: 'r_012',
        area: 'Tema',
        status: 'low_voltage',
        notes: 'Voltage drops whenever the neighbourhood generator starts. Battery charger is disconnected.',
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: minutesAgo(1200),
        verified: false,
        verifiedAt: null,
        upvotes: ['u_yaw_darko']
      },
      {
        id: 'r_013',
        area: 'Osu',
        status: 'outage',
        notes: 'Night outage that affected several streets. Power was restored later in the evening.',
        authorId: 'u_kojo_antwi',
        authorName: 'Kojo Antwi',
        createdAt: minutesAgo(1620),
        verified: true,
        verifiedAt: minutesAgo(1560),
        upvotes: ['u_demo_admin']
      },
      {
        id: 'r_014',
        area: 'Kumasi',
        status: 'outage',
        notes: 'Brief outage around midnight. Residents reported a loud bang from the transformer.',
        authorId: 'u_efua_owusu',
        authorName: 'Efua Owusu',
        createdAt: minutesAgo(1800),
        verified: false,
        verifiedAt: null,
        upvotes: ['u_demo_ama', 'u_yaw_darko']
      }
    ];
  }

  function buildSeedTips() {
    return [
      {
        id: 'tip_surge_1',
        title: 'Install a whole-home surge protector',
        category: 'Surge Protection',
        content: 'A single surge event can destroy televisions, fridges, and inverter boards. Ask a licensed electrician to install a whole-home surge protection device at your main distribution board, and use surge-protected extension boards for sensitive electronics.',
        official: true,
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: daysAgo(18),
        updatedAt: daysAgo(18)
      },
      {
        id: 'tip_surge_2',
        title: 'Unplug sensitive devices during flickering',
        category: 'Surge Protection',
        content: 'Brownouts and rapid voltage changes are hard on chargers, routers, and televisions. When the lights begin to flicker, unplug sensitive electronics until the supply stabilises. Keep phone chargers on a surge-protected strip rather than directly in the wall.',
        official: true,
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: daysAgo(16),
        updatedAt: daysAgo(16)
      },
      {
        id: 'tip_surge_3',
        title: 'Replace damaged extension boards immediately',
        category: 'Surge Protection',
        content: 'Cracked casings, exposed wires, and loose sockets are fire risks. Retire damaged extension boards and avoid daisy-chaining multiple adaptors. A certified board with an overload switch costs far less than replacing burnt appliances.',
        official: false,
        authorId: 'u_demo_ama',
        authorName: 'Ama Mensah',
        createdAt: daysAgo(9),
        updatedAt: daysAgo(9)
      },
      {
        id: 'tip_load_1',
        title: 'Stagger high-power appliances',
        category: 'Load Management',
        content: 'Avoid running the iron, microwave, air conditioner, and water heater at the same time. Staggering high-power appliances reduces the chance of tripping your main switch and keeps your inverter within its safe operating limit.',
        official: true,
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: daysAgo(21),
        updatedAt: daysAgo(21)
      },
      {
        id: 'tip_load_2',
        title: 'Know your inverter continuous load limit',
        category: 'Load Management',
        content: 'Check the continuous output rating of your inverter, not just its surge rating. Add up the wattage of the appliances you normally run together and keep the total comfortably below that limit. A 1kVA inverter should not be expected to carry a kettle, iron, and fridge at once.',
        official: true,
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: daysAgo(14),
        updatedAt: daysAgo(14)
      },
      {
        id: 'tip_load_3',
        title: 'Label your critical circuits',
        category: 'Load Management',
        content: 'Identify the circuits that keep essentials running: lights, fridge, router, and phone chargers. Label them clearly at the distribution board so you can isolate non-essential loads quickly during an outage or when running on backup power.',
        official: false,
        authorId: 'u_kojo_antwi',
        authorName: 'Kojo Antwi',
        createdAt: daysAgo(7),
        updatedAt: daysAgo(7)
      },
      {
        id: 'tip_battery_1',
        title: 'Keep batteries cool and ventilated',
        category: 'Battery Care',
        content: 'Heat shortens the life of inverter and solar batteries. Install batteries in a shaded, well-ventilated space away from direct sunlight and never enclose them in a sealed cupboard. Maintain at least 20cm of clearance around the battery bank.',
        official: true,
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: daysAgo(20),
        updatedAt: daysAgo(20)
      },
      {
        id: 'tip_battery_2',
        title: 'Avoid deep discharges on lead-acid batteries',
        category: 'Battery Care',
        content: 'Repeatedly draining a lead-acid battery below 50 percent shortens its lifespan. Configure your inverter cut-off voltage correctly and recharge promptly after an outage. If the battery struggles to hold charge, have it tested before buying a replacement.',
        official: true,
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: daysAgo(12),
        updatedAt: daysAgo(12)
      },
      {
        id: 'tip_battery_3',
        title: 'Check terminals and water levels monthly',
        category: 'Battery Care',
        content: 'Loose or corroded terminals cause overheating and poor charging. Inspect battery terminals monthly, clean corrosion with a bicarbonate solution, and tighten connections. For flooded batteries, top up with distilled water only after checking the recommended level.',
        official: false,
        authorId: 'u_efua_owusu',
        authorName: 'Efua Owusu',
        createdAt: daysAgo(5),
        updatedAt: daysAgo(5)
      },
      {
        id: 'tip_generator_1',
        title: 'Never run a generator indoors or in a garage',
        category: 'Generator Safety',
        content: 'Generator exhaust contains carbon monoxide, an invisible and odourless gas that can kill within minutes. Always run generators outdoors, well away from windows, doors, and air-conditioning intakes. Never operate one inside a garage, corridor, or enclosed compound.',
        official: true,
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: daysAgo(19),
        updatedAt: daysAgo(19)
      },
      {
        id: 'tip_generator_2',
        title: 'Use a proper changeover switch',
        category: 'Generator Safety',
        content: 'Backfeeding a generator through a wall socket can electrocute utility workers and damage your appliances. Have a licensed electrician install a proper changeover switch so mains and generator supply can never be connected at the same time.',
        official: true,
        authorId: 'u_demo_admin',
        authorName: 'Kwame Boateng',
        createdAt: daysAgo(11),
        updatedAt: daysAgo(11)
      },
      {
        id: 'tip_generator_3',
        title: 'Store fuel safely and refuel when cold',
        category: 'Generator Safety',
        content: 'Switch off and allow the generator to cool before refuelling. Store petrol in an approved container away from flames, direct sunlight, and children. Never smoke near the generator or fuel storage area, and wipe up spills immediately.',
        official: false,
        authorId: 'u_yaw_darko',
        authorName: 'Yaw Darko',
        createdAt: daysAgo(3),
        updatedAt: daysAgo(3)
      }
    ];
  }

  async function seedDatabase() {
    const existingUsers = readStorage(STORAGE_KEYS.users, null);
    if (!Array.isArray(existingUsers) || existingUsers.length === 0) {
      writeStorage(STORAGE_KEYS.users, buildSeedUsers());
    } else {
      let changed = false;
      DEMO_USERS.forEach((demo) => {
        if (!existingUsers.some((user) => normalizeEmail(user.email) === demo.email)) {
          existingUsers.push({ ...demo, createdAt: daysAgo(120) });
          changed = true;
        }
      });
      if (changed) writeStorage(STORAGE_KEYS.users, existingUsers);
    }

    if (!Array.isArray(readStorage(STORAGE_KEYS.reports, null))) {
      writeStorage(STORAGE_KEYS.reports, buildSeedReports());
    }

    if (!Array.isArray(readStorage(STORAGE_KEYS.tips, null))) {
      writeStorage(STORAGE_KEYS.tips, buildSeedTips());
    }

    const existingBookmarks = readStorage(STORAGE_KEYS.bookmarks, null);
    if (!existingBookmarks || typeof existingBookmarks !== 'object' || Array.isArray(existingBookmarks)) {
      writeStorage(STORAGE_KEYS.bookmarks, {
        u_demo_ama: ['tip_surge_1', 'tip_battery_1', 'tip_generator_1'],
        u_demo_admin: ['tip_load_1', 'tip_generator_2']
      });
    }

    localStorage.setItem(STORAGE_KEYS.seeded, SEED_VERSION);
  }

  async function ensureSeeded() {
    if (localStorage.getItem(STORAGE_KEYS.seeded) === SEED_VERSION) return;
    if (!seedPromise) {
      seedPromise = seedDatabase().catch((error) => {
        seedPromise = null;
        throw error;
      });
    }
    await seedPromise;
  }

  async function init() {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/health`) to confirm the Render API is available.
    return true;
  }

  async function getUsers() {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/users`).
    return readStorage(STORAGE_KEYS.users, []).map(publicUser);
  }

  async function getUserById(userId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/users/${userId}`).
    const users = readStorage(STORAGE_KEYS.users, []);
    const user = users.find((item) => item.id === userId);
    return publicUser(user);
  }

  async function registerUser(data) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/auth/register`, { method: 'POST', ... }).
    const fullName = String(data.fullName || '').trim();
    const email = normalizeEmail(data.email);
    const password = String(data.password || '');
    const neighborhood = normalizeArea(data.neighborhood);
    const backupSetup = BACKUP_OPTIONS.includes(data.backupSetup) ? data.backupSetup : 'None';

    if (fullName.length < 2) throw new Error('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
    if (password.length < 6) throw new Error('Your password must be at least 6 characters.');
    if (!neighborhood) throw new Error('Please enter your city, suburb, or neighbourhood.');

    const users = readStorage(STORAGE_KEYS.users, []);
    if (users.some((user) => normalizeEmail(user.email) === email)) {
      throw new Error('An account with this email already exists.');
    }

    const user = {
      id: uid('u'),
      fullName,
      email,
      password,
      neighborhood,
      backupSetup,
      role: 'user',
      createdAt: new Date().toISOString()
    };

    users.push(user);
    writeStorage(STORAGE_KEYS.users, users);
    return publicUser(user);
  }

  async function loginUser(email, password) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/auth/login`, { method: 'POST', ... }).
    const users = readStorage(STORAGE_KEYS.users, []);
    const normalizedEmail = normalizeEmail(email);
    const found = users.find((user) => normalizeEmail(user.email) === normalizedEmail);
    if (!found || found.password !== String(password || '')) {
      throw new Error('Invalid email or password. Please try again.');
    }
    return publicUser(found);
  }

  async function updateUser(userId, updates) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/users/${userId}`, { method: 'PATCH', ... }).
    const users = readStorage(STORAGE_KEYS.users, []);
    const index = users.findIndex((user) => user.id === userId);
    if (index === -1) throw new Error('Account not found.');

    const current = users[index];
    const next = { ...current };

    if (typeof updates.fullName === 'string') {
      const fullName = updates.fullName.trim();
      if (fullName.length < 2) throw new Error('Please enter your full name.');
      next.fullName = fullName;
    }

    if (typeof updates.neighborhood === 'string') {
      const neighborhood = normalizeArea(updates.neighborhood);
      if (!neighborhood) throw new Error('Please enter your neighbourhood.');
      next.neighborhood = neighborhood;
    }

    if (updates.backupSetup !== undefined) {
      if (!BACKUP_OPTIONS.includes(updates.backupSetup)) {
        throw new Error('Please choose a valid backup setup.');
      }
      next.backupSetup = updates.backupSetup;
    }

    users[index] = next;
    writeStorage(STORAGE_KEYS.users, users);
    return publicUser(next);
  }

  async function getUserReportCount(userId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/users/${userId}/reports/count`).
    const reports = readStorage(STORAGE_KEYS.reports, []);
    return reports.filter((report) => report.authorId === userId).length;
  }

  async function getReports() {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/reports`).
    const reports = readStorage(STORAGE_KEYS.reports, []);
    return [...reports].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async function addReport(data) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/reports`, { method: 'POST', ... }).
    const area = normalizeArea(data.area);
    const status = data.status;
    const notes = String(data.notes || '').replace(/\s+/g, ' ').trim();
    const users = readStorage(STORAGE_KEYS.users, []);
    const author = users.find((user) => user.id === data.authorId);

    if (!author) throw new Error('Please log in again to post a report.');
    if (!area) throw new Error('Please enter the area or neighbourhood.');
    if (area.length > 80) throw new Error('Area names must be 80 characters or fewer.');
    if (!STATUS[status]) throw new Error('Please choose a valid power status.');
    if (notes.length > 240) throw new Error('Notes must be 240 characters or fewer.');

    const report = {
      id: uid('r'),
      area,
      status,
      notes,
      authorId: author.id,
      authorName: author.fullName,
      createdAt: new Date().toISOString(),
      verified: false,
      verifiedAt: null,
      upvotes: []
    };

    const reports = readStorage(STORAGE_KEYS.reports, []);
    reports.push(report);
    writeStorage(STORAGE_KEYS.reports, reports);
    return { ...report };
  }

  async function upvoteReport(reportId, userId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/reports/${reportId}/upvote`, { method: 'POST', ... }).
    const reports = readStorage(STORAGE_KEYS.reports, []);
    const index = reports.findIndex((report) => report.id === reportId);
    if (index === -1) throw new Error('That report no longer exists.');
    if (!userId) throw new Error('Please log in to confirm a report.');

    const report = reports[index];
    const upvotes = Array.isArray(report.upvotes) ? report.upvotes : [];
    if (upvotes.includes(userId)) {
      return { report: { ...report, upvotes: [...upvotes] }, added: false };
    }

    const updated = { ...report, upvotes: [...upvotes, userId] };
    reports[index] = updated;
    writeStorage(STORAGE_KEYS.reports, reports);
    return { report: { ...updated, upvotes: [...updated.upvotes] }, added: true };
  }

  async function setReportVerified(reportId, verified) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/reports/${reportId}/verify`, { method: 'PATCH', ... }).
    const reports = readStorage(STORAGE_KEYS.reports, []);
    const index = reports.findIndex((report) => report.id === reportId);
    if (index === -1) throw new Error('That report no longer exists.');

    const updated = {
      ...reports[index],
      verified: Boolean(verified),
      verifiedAt: verified ? new Date().toISOString() : null
    };
    reports[index] = updated;
    writeStorage(STORAGE_KEYS.reports, reports);
    return { ...updated };
  }

  async function deleteReport(reportId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/reports/${reportId}`, { method: 'DELETE' }).
    const reports = readStorage(STORAGE_KEYS.reports, []);
    const next = reports.filter((report) => report.id !== reportId);
    if (next.length === reports.length) throw new Error('That report no longer exists.');
    writeStorage(STORAGE_KEYS.reports, next);
    return true;
  }

  async function getAreas() {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/areas`).
    const reports = readStorage(STORAGE_KEYS.reports, []);
    const users = readStorage(STORAGE_KEYS.users, []);
    const areas = new Set(AREAS);
    reports.forEach((report) => {
      if (report.area) areas.add(report.area);
    });
    users.forEach((user) => {
      if (user.neighborhood) areas.add(user.neighborhood);
    });
    return [...areas].sort((a, b) => a.localeCompare(b));
  }

  async function getAreaSummary(area) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/areas/${encodeURIComponent(area)}/summary`).
    const normalized = normalizeArea(area);
    const reports = readStorage(STORAGE_KEYS.reports, []);
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const recent = reports.filter((report) => {
      return report.area === normalized && new Date(report.createdAt).getTime() >= cutoff;
    });

    const counts = { on: 0, outage: 0, low_voltage: 0 };
    recent.forEach((report) => {
      if (counts[report.status] !== undefined) counts[report.status] += 1;
    });

    const activeOutages = recent.filter((report) => {
      return report.status === 'outage' || report.status === 'low_voltage';
    }).length;

    let dominantKey = null;
    ['outage', 'low_voltage', 'on'].forEach((key) => {
      if (counts[key] > (dominantKey ? counts[dominantKey] : 0)) dominantKey = key;
    });

    const latest = recent.reduce((current, report) => {
      if (!current) return report;
      return new Date(report.createdAt) > new Date(current.createdAt) ? report : current;
    }, null);

    return {
      area: normalized,
      totalRecent: recent.length,
      activeOutages,
      dominantKey,
      dominantStatus: dominantKey ? STATUS[dominantKey].label : 'No recent reports',
      latestAt: latest ? latest.createdAt : null
    };
  }

  async function getMetrics() {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/admin/metrics`).
    const reports = readStorage(STORAGE_KEYS.reports, []);
    const users = readStorage(STORAGE_KEYS.users, []);
    const latestByArea = new Map();

    reports.forEach((report) => {
      const existing = latestByArea.get(report.area);
      if (!existing || new Date(report.createdAt) > new Date(existing.createdAt)) {
        latestByArea.set(report.area, report);
      }
    });

    const activeOutageAreas = [...latestByArea.values()].filter((report) => {
      return report.status === 'outage' || report.status === 'low_voltage';
    }).length;

    return {
      totalReports: reports.length,
      activeOutageAreas,
      registeredUsers: users.length,
      verifiedReports: reports.filter((report) => report.verified).length
    };
  }

  async function getTips() {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/tips`).
    const tips = readStorage(STORAGE_KEYS.tips, []);
    return [...tips].sort((a, b) => {
      if (Boolean(a.official) !== Boolean(b.official)) return a.official ? -1 : 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  async function getOfficialAdvisories(limit) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/tips?official=true&limit=${limit}`).
    const tips = await getTips();
    const count = Number.isFinite(limit) && limit > 0 ? limit : 3;
    return tips.filter((tip) => tip.official).slice(0, count);
  }

  async function addTip(data) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/tips`, { method: 'POST', ... }).
    const title = String(data.title || '').replace(/\s+/g, ' ').trim();
    const category = data.category;
    const content = String(data.content || '').trim();
    const users = readStorage(STORAGE_KEYS.users, []);
    const author = users.find((user) => user.id === data.authorId);

    if (title.length < 4) throw new Error('Please enter a clear advisory title.');
    if (title.length > 120) throw new Error('Titles must be 120 characters or fewer.');
    if (!TIP_CATEGORIES.includes(category)) throw new Error('Please choose a valid category.');
    if (content.length < 20) throw new Error('Advisory content must be at least 20 characters.');
    if (content.length > 2000) throw new Error('Advisory content must be 2,000 characters or fewer.');

    const timestamp = new Date().toISOString();
    const tip = {
      id: uid('tip'),
      title,
      category,
      content,
      official: data.official !== false,
      authorId: data.authorId,
      authorName: author ? author.fullName : 'GRIDWATCH Admin',
      createdAt: timestamp,
      updatedAt: timestamp
    };

    const tips = readStorage(STORAGE_KEYS.tips, []);
    tips.push(tip);
    writeStorage(STORAGE_KEYS.tips, tips);
    return { ...tip };
  }

  async function updateTip(tipId, updates) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/tips/${tipId}`, { method: 'PATCH', ... }).
    const tips = readStorage(STORAGE_KEYS.tips, []);
    const index = tips.findIndex((tip) => tip.id === tipId);
    if (index === -1) throw new Error('That advisory no longer exists.');

    const next = { ...tips[index] };

    if (updates.title !== undefined) {
      const title = String(updates.title).replace(/\s+/g, ' ').trim();
      if (title.length < 4) throw new Error('Please enter a clear advisory title.');
      if (title.length > 120) throw new Error('Titles must be 120 characters or fewer.');
      next.title = title;
    }

    if (updates.category !== undefined) {
      if (!TIP_CATEGORIES.includes(updates.category)) throw new Error('Please choose a valid category.');
      next.category = updates.category;
    }

    if (updates.content !== undefined) {
      const content = String(updates.content).trim();
      if (content.length < 20) throw new Error('Advisory content must be at least 20 characters.');
      if (content.length > 2000) throw new Error('Advisory content must be 2,000 characters or fewer.');
      next.content = content;
    }

    next.updatedAt = new Date().toISOString();
    tips[index] = next;
    writeStorage(STORAGE_KEYS.tips, tips);
    return { ...next };
  }

  async function deleteTip(tipId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/tips/${tipId}`, { method: 'DELETE' }).
    const tips = readStorage(STORAGE_KEYS.tips, []);
    const next = tips.filter((tip) => tip.id !== tipId);
    if (next.length === tips.length) throw new Error('That advisory no longer exists.');
    writeStorage(STORAGE_KEYS.tips, next);

    const bookmarks = readStorage(STORAGE_KEYS.bookmarks, {});
    Object.keys(bookmarks).forEach((userId) => {
      bookmarks[userId] = (bookmarks[userId] || []).filter((id) => id !== tipId);
    });
    writeStorage(STORAGE_KEYS.bookmarks, bookmarks);
    return true;
  }

  async function getBookmarkIds(userId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/users/${userId}/bookmarks`).
    const bookmarks = readStorage(STORAGE_KEYS.bookmarks, {});
    const ids = bookmarks[userId];
    return Array.isArray(ids) ? [...ids] : [];
  }

  async function getBookmarkedTips(userId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/users/${userId}/bookmarks/tips`).
    const ids = await getBookmarkIds(userId);
    const tips = await getTips();
    const byId = new Map(tips.map((tip) => [tip.id, tip]));
    return ids.map((id) => byId.get(id)).filter(Boolean);
  }

  async function isBookmarked(userId, tipId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/users/${userId}/bookmarks/${tipId}`).
    const ids = await getBookmarkIds(userId);
    return ids.includes(tipId);
  }

  async function toggleBookmark(userId, tipId) {
    await ensureSeeded();
    // TODO: Replace with fetch(`${API_BASE_URL}/users/${userId}/bookmarks/${tipId}`, { method: 'POST' | 'DELETE' }).
    if (!userId) throw new Error('Please log in to bookmark tips.');
    const tips = readStorage(STORAGE_KEYS.tips, []);
    if (!tips.some((tip) => tip.id === tipId)) throw new Error('That guide no longer exists.');

    const bookmarks = readStorage(STORAGE_KEYS.bookmarks, {});
    const current = Array.isArray(bookmarks[userId]) ? [...bookmarks[userId]] : [];
    const existingIndex = current.indexOf(tipId);
    let bookmarked;

    if (existingIndex === -1) {
      current.push(tipId);
      bookmarked = true;
    } else {
      current.splice(existingIndex, 1);
      bookmarked = false;
    }

    bookmarks[userId] = current;
    writeStorage(STORAGE_KEYS.bookmarks, bookmarks);
    return { bookmarked, ids: [...current] };
  }

  function formatRelativeTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Unknown time';
    const diffMs = Date.now() - date.getTime();
    const minutes = Math.max(0, Math.floor(diffMs / 60000));

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min${minutes === 1 ? '' : 's'} ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;

    return date.toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Unknown time';
    return date.toLocaleString('en-GH', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  function formatDate(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Unknown date';
    return date.toLocaleDateString('en-GH', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  return {
    API_BASE_URL,
    AREAS: [...AREAS],
    BACKUP_OPTIONS: [...BACKUP_OPTIONS],
    TIP_CATEGORIES: [...TIP_CATEGORIES],
    STATUS,
    escapeHTML,
    formatRelativeTime,
    formatDateTime,
    formatDate,
    init,
    getUsers,
    getUserById,
    registerUser,
    loginUser,
    updateUser,
    getUserReportCount,
    getReports,
    addReport,
    upvoteReport,
    setReportVerified,
    deleteReport,
    getAreas,
    getAreaSummary,
    getMetrics,
    getTips,
    getOfficialAdvisories,
    addTip,
    updateTip,
    deleteTip,
    getBookmarkIds,
    getBookmarkedTips,
    isBookmarked,
    toggleBookmark
  };
})();

window.GridWatchAPI = GridWatchAPI;
