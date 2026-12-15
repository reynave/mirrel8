const crypto = require('crypto');
const path = require('path');
const express = require('express');

const store = require('./lib/store');
const envFile = require('./lib/env-file');
const database = require('./lib/database');
const { validateDatabaseForm, validateAdminForm } = require('./lib/validation');

/**
 * Wizard instalasi database CMS MIRREL 9.
 * Router ini berdiri sendiri: view, CSS, dan logikanya hanya ada di folder install/.
 * Dipasang di server.js sebagai app.use('/install', require('./install')).
 */
const router = express.Router();

const BASE_URL = '/install';
const VIEWS_DIR = path.join(__dirname, 'views');
const PUBLIC_DIR = path.join(__dirname, 'public');
const COOKIE_NAME = 'mirrel9_install';
const COOKIE_MAX_AGE = 30 * 60 * 1000;

function wrap(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function parseCookies(header) {
  const cookies = {};

  if (!header) {
    return cookies;
  }

  header.split(';').forEach((part) => {
    const index = part.indexOf('=');
    if (index < 0) {
      return;
    }

    const key = part.slice(0, index).trim();
    const rawValue = part.slice(index + 1).trim();

    if (!key) {
      return;
    }

    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch (error) {
      cookies[key] = rawValue;
    }
  });

  return cookies;
}

function getSession(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  const existing = store.getSession(cookies[COOKIE_NAME]);

  if (existing) {
    return existing;
  }

  const session = store.createSession();
  res.cookie(COOKIE_NAME, session.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: BASE_URL,
    maxAge: COOKIE_MAX_AGE,
  });

  return session;
}

function csrfValid(session, token) {
  if (!session || typeof token !== 'string') {
    return false;
  }

  const expected = Buffer.from(session.csrf, 'utf8');
  const received = Buffer.from(token, 'utf8');

  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

function render(res, viewName, locals = {}) {
  return res.render(path.join(VIEWS_DIR, viewName), locals);
}

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

// ---------- Middleware lokal ----------
router.use((req, res, next) => {
  res.locals.baseUrl = BASE_URL;
  res.locals.year = new Date().getFullYear();
  res.locals.appName = 'MIRREL 9';
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/install.css', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'install.css'));
});

router.use((req, res, next) => {
  if (!isProduction()) {
    return next();
  }

  return render(res, 'disabled.ejs', {
    title: 'Installer dinonaktifkan',
    step: 0,
  });
});

// ---------- Langkah 0: gerbang ----------
router.get('/', (req, res) => {
  const lock = envFile.readLock();
  const force = String(req.query.force || '') === '1';

  if (lock && !force) {
    return render(res, 'locked.ejs', {
      title: 'Instalasi sudah selesai',
      step: 0,
      lock,
    });
  }

  return res.redirect(force ? `${BASE_URL}/database?force=1` : `${BASE_URL}/database`);
});

// ---------- Langkah 1: koneksi database ----------
router.get('/database', (req, res) => {
  const session = getSession(req, res);
  const force = String(req.query.force || '') === '1' || session.data.force === true;
  const lock = envFile.readLock();

  if (lock && !force) {
    return res.redirect(BASE_URL);
  }

  if (force) {
    session.data.force = true;
    store.saveSession(session);
  }

  const notice = session.data.probe || null;
  delete session.data.probe;
  store.saveSession(session);

  return render(res, 'step-database.ejs', {
    title: 'Langkah 1 - Koneksi Database',
    step: 1,
    csrf: session.csrf,
    values: session.data.database || envFile.getDatabaseDefaults(),
    errors: [],
    notice,
    force,
  });
});

router.post('/database', wrap(async (req, res) => {
  const session = getSession(req, res);
  const force = session.data.force === true || String(req.body.force || '') === '1';
  const action = String(req.body.action || '') === 'test' ? 'test' : 'next';
  const { values, errors } = validateDatabaseForm(req.body);

  const renderStep = (errorList, notice = null) => render(res, 'step-database.ejs', {
    title: 'Langkah 1 - Koneksi Database',
    step: 1,
    csrf: session.csrf,
    values,
    errors: errorList,
    notice,
    force,
  });

  if (!csrfValid(session, req.body._csrf)) {
    return renderStep([{ field: '_csrf', message: 'Sesi formulir kedaluwarsa. Muat ulang halaman lalu coba lagi.' }]);
  }

  if (errors.length) {
    return renderStep(errors);
  }

  try {
    const probe = await database.testConnection(values);

    if (action === 'test') {
      session.data.database = values;
      session.data.probe = {
        type: 'success',
        message: `Koneksi berhasil ke server MySQL ${probe.version}. Database "${values.database}" ${probe.databaseExists ? 'sudah ada dan akan dipakai ulang' : 'belum ada dan akan dibuat'}.`,
      };
      store.saveSession(session);
      return res.redirect(`${BASE_URL}/database${force ? '?force=1' : ''}`);
    }

    await database.ensureDatabase(values);
    await database.runSchema(values);
    const inspect = await database.inspectInstall(values);

    session.data.database = values;
    session.data.probe = null;
    session.data.force = force;
    session.data.inspect = inspect;
    store.saveSession(session);

    return res.redirect(`${BASE_URL}/admin`);
  } catch (error) {
    return renderStep([{ field: 'database', message: database.describeError(error) }]);
  }
}));

// ---------- Langkah 2: akun administrator ----------
router.get('/admin', (req, res) => {
  const session = getSession(req, res);

  if (!session.data.database) {
    return res.redirect(`${BASE_URL}/database`);
  }

  const { password, ...databaseInfo } = session.data.database;

  return render(res, 'step-admin.ejs', {
    title: 'Langkah 2 - Akun Administrator',
    step: 2,
    csrf: session.csrf,
    values: { name: 'Administrator MIRREL', email: '', seedDemo: true },
    errors: [],
    notice: null,
    databaseInfo,
    inspect: session.data.inspect || null,
    force: session.data.force === true,
  });
});

router.post('/admin', wrap(async (req, res) => {
  const session = getSession(req, res);
  const config = session.data.database;
  const { values, errors } = validateAdminForm(req.body);

  if (!config) {
    return res.redirect(`${BASE_URL}/database`);
  }

  const { password, ...databaseInfo } = config;

  const renderStep = (errorList) => render(res, 'step-admin.ejs', {
    title: 'Langkah 2 - Akun Administrator',
    step: 2,
    csrf: session.csrf,
    values,
    errors: errorList,
    notice: null,
    databaseInfo,
    inspect: session.data.inspect || null,
    force: session.data.force === true,
  });

  if (!csrfValid(session, req.body._csrf)) {
    return renderStep([{ field: '_csrf', message: 'Sesi formulir kedaluwarsa. Muat ulang halaman lalu coba lagi.' }]);
  }

  if (errors.length) {
    return renderStep(errors);
  }

  let result;

  try {
    result = await database.installAdmin(config, values, { seedDemo: values.seedDemo });
  } catch (error) {
    return renderStep([{ field: 'database', message: database.describeError(error) }]);
  }

  const installedAt = new Date();
  let envPath;
  let lockPath;

  try {
    envPath = envFile.writeEnvFile({
      DB_HOST: config.host,
      DB_PORT: String(config.port),
      DB_USER: config.user,
      DB_PASSWORD: config.password || '',
      DB_NAME: config.database,
      DB_POOL_LIMIT: '10',
      JWT_SECRET: envFile.generateSecret(),
      JWT_EXPIRES_IN: '7d',
      SESSION_SECRET: envFile.generateSecret(),
      SESSION_COOKIE_NAME: 'mirrel9.sid',
      SESSION_EXPIRES_HOURS: '168',
    });

    lockPath = envFile.writeLock({
      installed_at: installedAt.toISOString(),
      database: config.database,
      host: `${config.host}:${config.port}`,
      admin_email: values.email,
      editor_created: result.editorCreated,
      demo_pages: result.pagesCreated,
      demo_posts: result.postsCreated,
      installer: 'wizard /install',
    });
  } catch (error) {
    return renderStep([{ field: 'database', message: `Data database sudah dibuat, tetapi gagal menulis file konfigurasi: ${error.message}` }]);
  }

  session.data.summary = {
    adminName: values.name,
    adminEmail: values.email,
    database: config.database,
    host: `${config.host}:${config.port}`,
    user: config.user,
    editorCreated: result.editorCreated,
    pagesCreated: result.pagesCreated,
    postsCreated: result.postsCreated,
    installedAt: installedAt.toISOString(),
    envPath,
    lockPath,
  };

  delete session.data.database;
  delete session.data.inspect;
  delete session.data.force;
  store.saveSession(session);

  return res.redirect(`${BASE_URL}/selesai`);
}));

// ---------- Langkah 3: selesai ----------
router.get('/selesai', (req, res) => {
  const session = getSession(req, res);
  const summary = session.data.summary;

  if (!summary) {
    return res.redirect(BASE_URL);
  }

  return render(res, 'step-finish.ejs', {
    title: 'Langkah 3 - Instalasi Selesai',
    step: 3,
    summary,
    demoEditor: database.DEMO_EDITOR,
  });
});

// ---------- Fallback & error handler khusus installer ----------
router.use((req, res) => res.redirect(BASE_URL));

router.use((error, req, res, next) => {
  console.error('[INSTALL] Error wizard:', error);

  if (res.headersSent) {
    return next(error);
  }

  return res.status(500).render(path.join(VIEWS_DIR, 'error.ejs'), {
    title: 'Terjadi kesalahan',
    step: 0,
    message: database.describeError(error),
    detail: process.env.NODE_ENV === 'production' ? null : error.stack,
  });
});

module.exports = router;
