const jwt = require('jsonwebtoken');

const FALLBACK_SECRET = 'mirrel9-dev-secret-change-me';

function getSecret() {
  return process.env.JWT_SECRET || FALLBACK_SECRET;
}

function getExpiresIn() {
  return process.env.JWT_EXPIRES_IN || '7d';
}

/**
 * Membuat access token JWT.
 *
 * @param {object} payload - data yang disimpan di dalam token (mis. { sub, email, role })
 * @returns {string}
 */
function signToken(payload) {
  return jwt.sign(payload, getSecret(), { expiresIn: getExpiresIn() });
}

/**
 * Verifikasi token JWT. Melempar error jika tidak valid/kedaluwarsa.
 *
 * @param {string} token
 * @returns {object} payload token
 */
function verifyToken(token) {
  return jwt.verify(token, getSecret());
}

module.exports = { signToken, verifyToken, getExpiresIn };
