require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const cors = require('cors');

const router = require('./system/router');
const installRouter = require('./install');
const { notFoundHandler, errorHandler } = require('./system/middleware/error.middleware');
const { SESSION_COOKIE_NAME, getSessionMaxAgeMs } = require('./system/middleware/session.middleware');
const db = require('./system/model/db');
const { formatDate, truncate } = require('./system/helper/format');
const { cleanText } = require('./system/helper/sanitize');
const { pageHref, postHref } = require('./system/helper/navigation');
const { asLogin, asLoginWidgets } = require('./system/helper/editor');

// Global functions for theme controllers:
// - asLogin(dataReturn): parses `dataReturn` and swaps the post editor fields
//   (`content` -> Quill widget; `title`, `h1`..`h6` -> inline contenteditable)
//   with internal partial markup only when `login` is true.
// - asLoginWidgets(widgets, { login, table }): same swap for `context.widgets(...)`
//   rows (editor metadata targets the `widgets` CMS alias).
global.asLogin = asLogin;
global.asLoginWidgets = asLoginWidgets;

const app = express();
const PORT = Number(process.env.PORT || 3000);

// ---------- View engine (EJS) ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'themes', 'view'));

// ---------- Security & parser middleware ----------
// CSP sengaja dinonaktifkan (`contentSecurityPolicy: false`) agar view bebas memuat aset
// dari CDN eksternal apa pun (Bootstrap, Editor.js, font, gambar, iframe embed) tanpa
// perlu memasukkan URL satu per satu ke allowlist. Tidak ada <meta> CSP di view.
// Header keamanan helmet lainnya (X-Content-Type-Options, X-Frame-Options, Referrer-Policy,
// HSTS, dsb.) tetap aktif.
// Catatan bila nanti CSP diaktifkan lagi: Editor.js menyuntikkan <style> saat runtime
// (vite-plugin-css-injected-by-js) dan tool `embed` memerlukan iframe eksternal.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Configure session middleware
app.use(session({
  name: SESSION_COOKIE_NAME,    // cookie session website (login form /login)
  secret: process.env.SESSION_SECRET || 'replace-with-a-strong-random-secret',
  resave: false,              // Prevents saving unmodified sessions back to the store
  saveUninitialized: false,   // Prevents creating empty sessions until data is stored
  cookie: {
    httpOnly: true,           // Blocks client-side JS from reading the cookie
    secure: process.env.NODE_ENV === 'production', // True requires HTTPS
    sameSite: 'lax',          // Helps protect against CSRF
    maxAge: getSessionMaxAgeMs() // SESSION_EXPIRES_HOURS (jam) di .env, default 168 jam = 7 hari
  }
}));


// ---------- Static files ----------
// System assets in system/public (editor widget JS/CSS) are served at /system
// only for logged-in users; guests receive 404, except the public widget grid
// stylesheet (needed by the guest pages.ejs widget cards too). maxAge 0 + ETag
// keeps development assets fresh (the browser always revalidates).
const PUBLIC_SYSTEM_ASSETS = new Set(['/styles/drag-and-drop.css']);
app.use('/system', (req, res, next) => {
  if (PUBLIC_SYSTEM_ASSETS.has(req.path)) return next();
  if (!req.session || !req.session.user) return res.status(404).end();
  return next();
}, express.static(path.join(__dirname, 'system', 'public'), { maxAge: 0 }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));

// ---------- Global variables shared with every EJS view ----------
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.year = new Date().getFullYear();
  res.locals.appName = 'MIRREL 9';
  res.locals.formatDate = formatDate;
  res.locals.truncate = truncate;
  res.locals.plainText = cleanText;
  res.locals.pageHref = pageHref;
  res.locals.postHref = postHref;
  // Status login global untuk semua view EJS: true bila session login aktif.
  res.locals.login = Boolean(req.session && req.session.user);
  next();
});

// ---------- Database installation wizard (self-contained, all code lives in install/) ----------
app.use('/install', installRouter);

// ---------- Application routes ----------
app.use(router);

// ---------- 404 & error handler ----------
app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(PORT, () => {
  console.log(`[APP] CMS MIRREL 9 is running at http://localhost:${PORT}`);
  console.log(`[API] Health check: http://localhost:${PORT}/api/v1/health`);
  console.log(`[INSTALL] Database installation wizard: http://localhost:${PORT}/install`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`[APP] Port ${PORT} is already in use. Change PORT in the .env file and run the server again.`);
    process.exit(1);
  }

  console.error('[APP] Failed to start the server:', error);
  process.exit(1);
});

// Check the database connection without blocking startup
db.testConnection()
  .then(() => console.log('[DB] Database connection established'))
  .catch((error) => {
    console.warn(`[DB] Database is not ready yet (${error.code || error.message}).`);
    console.warn(`[DB] Open http://localhost:${PORT}/install to use the installation wizard, or run "npm run db:setup".`);
  });

// ---------- Graceful shutdown ----------
function shutdown(signal) {
  console.log(`\n[APP] Received ${signal}, shutting down the server...`);

  server.close(async () => {
    try {
      await db.closePool();
      console.log('[DB] Connection pool closed');
    } catch (error) {
      console.error('[DB] Failed to close the connection pool:', error.message);
    }
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10000).unref();
}

['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => shutdown(signal)));

module.exports = app;
