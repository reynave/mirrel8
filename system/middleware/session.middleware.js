/**
 * Helper autentikasi berbasis session untuk halaman website (EJS).
 *
 * API tetap memakai JWT (middleware/auth.middleware.js), sedangkan form login
 * web menyimpan data user di `req.session.user` sehingga tidak perlu token di
 * browser. Session disetel di server.js.
 */

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'mirrel9.sid';
const LOGIN_PATH = '/login';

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

module.exports = { SESSION_COOKIE_NAME, LOGIN_PATH, loadSessionUser, requireSessionUser };
