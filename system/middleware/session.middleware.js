/**
 * Helper autentikasi berbasis session untuk halaman website (EJS).
 *
 * API tetap memakai JWT (middleware/auth.middleware.js), sedangkan form login
 * web menyimpan data user di `req.session.user` sehingga tidak perlu token di
 * browser. Session disetel di server.js.
 */

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'mirrel9.sid';
const LOGIN_PATH = '/login';

/** Default umur login session dalam jam (168 jam = 7 hari, sama dengan JWT_EXPIRES_IN=7d). */
const DEFAULT_SESSION_EXPIRES_HOURS = 168;

/**
 * Umur login session (cookie `express-session`) dalam jam, dari
 * `SESSION_EXPIRES_HOURS` di `.env`. Nilai tidak valid/kosong -> 168 jam.
 * Samakan nilainya dengan `JWT_EXPIRES_IN` (mis. `7d` = 168 jam).
 *
 * @returns {number} jam (positif)
 */
function getSessionExpiresHours() {
  const hours = Number(process.env.SESSION_EXPIRES_HOURS);
  if (Number.isFinite(hours) && hours > 0) return hours;
  return DEFAULT_SESSION_EXPIRES_HOURS;
}

/**
 * Umur login session dalam milidetik untuk `cookie.maxAge` express-session.
 *
 * @returns {number}
 */
function getSessionMaxAgeMs() {
  return Math.round(getSessionExpiresHours() * 60 * 60 * 1000);
}

/**
 * Menyalin data user dari session ke `res.locals.sessionUser` agar partial
 * (mis. navbar) bisa menampilkan status login tanpa mengubah setiap controller.
 *
 * @type {import('express').RequestHandler}
 */
function loadSessionUser(req, res, next) {
  res.locals.sessionUser = req.session && req.session.user ? req.session.user : null;
  next();
}

/**
 * Proteksi halaman web: tamu diarahkan ke /login dengan parameter `next`
 * berisi URL asal supaya setelah login bisa kembali ke halaman tersebut.
 *
 * @type {import('express').RequestHandler}
 */
function requireSessionUser(req, res, next) {
  if (req.session && req.session.user) return next();

  const target = req.originalUrl && req.originalUrl.startsWith('/') ? req.originalUrl : '/';
  return res.redirect(`${LOGIN_PATH}?next=${encodeURIComponent(target)}`);
}

module.exports = {
  SESSION_COOKIE_NAME,
  LOGIN_PATH,
  DEFAULT_SESSION_EXPIRES_HOURS,
  getSessionExpiresHours,
  getSessionMaxAgeMs,
  loadSessionUser,
  requireSessionUser,
};
