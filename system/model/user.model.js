const db = require('./db');

const PUBLIC_FIELDS = 'id, name, email, role, created_at, updated_at';

/**
 * @param {string} email
 * @returns {Promise<object|null>} user beserta password hash
 */
async function findByEmail(email) {
  const rows = await db.query(
    `SELECT ${PUBLIC_FIELDS}, password FROM users WHERE email = ? LIMIT 1`,
    [String(email).toLowerCase().trim()],
  );
  return rows[0] || null;
}

/**
 * @param {number} id
 * @returns {Promise<object|null>} user tanpa password
 */
async function findById(id) {
  const rows = await db.query(
    `SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/**
 * @param {{ name: string, email: string, password: string, role?: string }} data
 * @returns {Promise<object>} user yang baru dibuat (tanpa password)
 */
async function create({ name, email, password, role = 'user' }) {
  const result = await db.query(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
    [name, String(email).toLowerCase().trim(), password, role],
  );

  return findById(result.insertId);
}

/**
 * @param {string} email
 * @param {number|null} excludeId
 * @returns {Promise<boolean>}
 */
async function emailExists(email, excludeId = null) {
  const params = [String(email).toLowerCase().trim()];
  let sql = 'SELECT id FROM users WHERE email = ?';

  if (excludeId) {
    sql += ' AND id <> ?';
    params.push(excludeId);
  }

  const rows = await db.query(`${sql} LIMIT 1`, params);
  return rows.length > 0;
}

module.exports = { findByEmail, findById, create, emailExists };
