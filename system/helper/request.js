/**
 * Helper pemeriksaan request (dipakai controller web & middleware error).
 */

/**
 * Apakah klien meminta data mentah lewat query `?data=json`?
 * Contoh: `/?data=json`, `/berita?data=json&page=1`, `/post?data=json`,
 * `/berita/tips-menulis-konten-yang-mudah-dibaca?data=json`.
 *
 * @param {import('express').Request} req
 * @returns {boolean}
 */
function wantsJsonData(req) {
  const flag = req && req.query ? req.query.data : null;
  const value = Array.isArray(flag) ? flag[0] : flag;

  return String(value || '').trim().toLowerCase() === 'json';
}

module.exports = { wantsJsonData };
