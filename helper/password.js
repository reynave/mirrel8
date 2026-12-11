const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 10;

/**
 * @param {string} plainPassword
 * @returns {Promise<string>} hash bcrypt
 */
function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), SALT_ROUNDS);
}

/**
 * @param {string} plainPassword
 * @param {string} passwordHash
 * @returns {Promise<boolean>}
 */
function verifyPassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) return Promise.resolve(false);
  return bcrypt.compare(String(plainPassword), String(passwordHash));
}

module.exports = { hashPassword, verifyPassword };
