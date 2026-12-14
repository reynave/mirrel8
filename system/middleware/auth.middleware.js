const HttpError = require('../helper/httpError');
const { verifyToken } = require('../helper/jwt');
const userModel = require('../model/user.model');

const ALLOWED_ROLES = ['admin', 'editor', 'user'];

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

/**
 * Mengubah token menjadi payload. Error JWT dipetakan ke HttpError 401.
 */
function decodeToken(token) {
  try {
    return verifyToken(token);
  } catch (error) {
    const message = error.name === 'TokenExpiredError'
      ? 'Token sudah kedaluwarsa, silakan login ulang'
      : 'Token tidak valid';
    throw new HttpError(401, message);
  }
}

/**
 * Middleware wajib login (Bearer token).
 */
async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw new HttpError(401, 'Token akses tidak ditemukan');

    const payload = decodeToken(token);
    const user = await userModel.findById(payload.sub);
    if (!user) throw new HttpError(401, 'User pemilik token tidak ditemukan');

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Middleware opsional: jika token valid, req.user diisi; jika tidak, lanjut sebagai guest.
 * Dipakai endpoint publik yang perilakunya berbeda untuk user login.
 */
async function optionalAuthenticate(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const payload = decodeToken(token);
    const user = await userModel.findById(payload.sub);
    if (user) req.user = user;
  } catch (error) {
    // Token salah/kedaluwarsa di endpoint publik cukup diabaikan.
  }

  return next();
}

/**
 * Middleware wajib login untuk endpoint yang dipakai halaman web sekaligus
 * klien REST API: memakai Bearer token bila ada, atau session cookie
 * (`req.session.user` hasil POST /login) bila tidak ada header Authorization.
 * Role user dibaca ulang dari database agar perubahan role langsung berlaku.
 */
async function authenticateSessionOrToken(req, res, next) {
  if (extractToken(req)) return authenticate(req, res, next);

  try {
    const sessionUser = req.session && req.session.user;
    if (!sessionUser || !sessionUser.id) {
      throw new HttpError(401, 'Silakan login terlebih dahulu');
    }

    const user = await userModel.findById(sessionUser.id);
    if (!user) throw new HttpError(401, 'User pada session tidak ditemukan');

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Middleware pembatas role.
 *
 * @param {...string} roles - role yang diizinkan, mis. authorize('admin', 'editor')
 */
function authorize(...roles) {
  const allowed = roles.flat().filter((role) => ALLOWED_ROLES.includes(role));

  return function authorizeRole(req, res, next) {
    if (!req.user) return next(new HttpError(401, 'Autentikasi diperlukan'));
    if (!allowed.length || allowed.includes(req.user.role)) return next();
    return next(new HttpError(403, 'Role Anda tidak memiliki akses untuk aksi ini'));
  };
}

module.exports = { authenticate, authenticateSessionOrToken, optionalAuthenticate, authorize };
