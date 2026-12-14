const mysql = require('mysql2/promise');

/**
 * Connection pool MySQL/MariaDB.
 * Konfigurasi diambil dari file .env (lihat .env.example).
 */
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'cms_mirrel9',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
  queueLimit: 0,
  dateStrings: true,
  charset: 'utf8mb4_general_ci',
});

/**
 * Menjalankan query biasa (bukan prepared statement) agar
 * placeholder LIMIT ? / OFFSET ? juga aman dipakai.
 *
 * @param {string} sql
 * @param {Array<any>} params
 * @returns {Promise<Array<object>>}
 */
async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/**
 * Ping database untuk endpoint health check.
 *
 * @returns {Promise<boolean>}
 */
async function testConnection() {
  const rows = await query('SELECT 1 AS ok');
  return Array.isArray(rows) && rows[0] && rows[0].ok === 1;
}

async function closePool() {
  await pool.end();
}

module.exports = { pool, query, testConnection, closePool };
