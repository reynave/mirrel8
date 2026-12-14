const db = require('../../model/db');
const { success } = require('../../helper/response');
const packageJson = require('../../../package.json');

/**
 * GET /api/v1/health
 * Cek status aplikasi + koneksi database.
 */
async function check(req, res) {
  let database = 'up';

  try {
    await db.testConnection();
  } catch (error) {
    database = 'down';
  }

  return success(res, {
    application: 'CMS MIRREL',
    version: packageJson.version,
    environment: process.env.NODE_ENV || 'development',
    database,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  }, database === 'up' ? 'API berjalan normal' : 'API berjalan, tetapi database tidak dapat diakses');
}

module.exports = { check };
