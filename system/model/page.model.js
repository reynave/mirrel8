const db = require('./db');

/**
 * Model untuk tabel `pages` (struktur menu/halaman bergaya WordPress).
 * Nama kolom memakai camelCase sehingga selalu dibungkus backtick di SQL.
 */

// Urutan mengikuti `database/schema.sql` (tabel `pages`). Kolom `presence`
// wajib ada: `page.controller.js` (`assertPublicPage`) dan endpoint publik
// memakai nilainya untuk menyembunyikan halaman, dan `ilock` dipakai untuk
// proteksi PUT/DELETE (423). Jangan hapus kolom dari daftar ini.
const COLUMNS = [
  'id', 'pagesId', 'ilock', 'landingPage', 'status', 'post',
  'name', 'slug', 'url', 'themes',
  'metadataDescription', 'metadataKeywords', 'metadataImage',
  'sorting', 'href', 'hrefTargetBlank', 'presence',
  'inputDate', 'updateDate', 'inputBy', 'updateBy',
];

/** Nama kolom camelCase wajib dibungkus backtick di MySQL. */
const quote = (column) => `\`${column}\``;

const SELECT_FIELDS = COLUMNS.map((column) => `p.${quote(column)}`).join(',\n  ');

const INSERT_FIELDS = [
  'pagesId', 'ilock', 'landingPage', 'status', 'post',
  'name', 'slug', 'url', 'themes',
  'metadataDescription', 'metadataKeywords', 'metadataImage',
  'sorting', 'href', 'hrefTargetBlank', 'presence',
  'inputBy', 'updateBy',
];

const UPDATE_ALLOWED_FIELDS = [...INSERT_FIELDS, 'updateDate'];

/**
 * Daftar halaman dengan filter, pencarian, dan pagination.
 *
 * @param {{
 *   limit?: number, offset?: number,
 *   status?: number|null, presence?: number|null,
 *   landingPage?: number|null, pagesId?: number|null,
 *   search?: string
 * }} options
 * @returns {Promise<{ rows: Array<object>, total: number }>}
 */
async function findAll({
  limit = 10,
  offset = 0,
  status = null,
  presence = null,
  landingPage = null,
  pagesId = null,
  search = '',
} = {}) {
  const conditions = [];
  const params = [];

  if (status !== null && status !== undefined) {
    conditions.push('p.`status` = ?');
    params.push(status);
  }

  if (presence !== null && presence !== undefined) {
    conditions.push('p.`presence` = ?');
    params.push(presence);
  }

  if (landingPage !== null && landingPage !== undefined) {
    conditions.push('p.`landingPage` = ?');
    params.push(landingPage);
  }

  if (pagesId !== null && pagesId !== undefined) {
    conditions.push('p.`pagesId` = ?');
    params.push(pagesId);
  }

  if (search) {
    conditions.push('(p.`name` LIKE ? OR p.`slug` LIKE ? OR p.`url` LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRows = await db.query(
    `SELECT COUNT(*) AS total FROM \`pages\` p ${whereClause}`,
    params,
  );

  const rows = await db.query(
    `SELECT ${SELECT_FIELDS}
       FROM \`pages\` p
       ${whereClause}
      ORDER BY p.\`sorting\` ASC, p.\`id\` ASC
      LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return { rows, total: Number(countRows[0] ? countRows[0].total : 0) };
}

/**
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const rows = await db.query(
    `SELECT ${SELECT_FIELDS}
       FROM \`pages\` p
      WHERE p.\`id\` = ?
      LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/**
 * @param {{ pagesId?: number, ilock?: number, landingPage?: number, status?: number, post?: number,
 *   name: string, url: string, themes?: string, metadataDescription?: string, metadataKeywords?: string,
 *   metadataImage?: string, sorting?: number, href?: string, hrefTargetBlank?: number, presence?: number,
 *   inputBy?: number, updateBy?: number }} data
 * @returns {Promise<object>}
 */
async function create(data) {
  const columns = INSERT_FIELDS.map(quote).join(', ');
  const placeholders = INSERT_FIELDS.map(() => '?').join(', ');
  const params = INSERT_FIELDS.map((field) => (data[field] === undefined ? null : data[field]));

  const result = await db.query(
    `INSERT INTO \`pages\` (${columns}) VALUES (${placeholders})`,
    params,
  );

  return findById(result.insertId);
}

/**
 * Update parsial: hanya kolom yang dikirim yang diubah.
 *
 * @param {number} id
 * @param {object} data
 * @returns {Promise<object|null>}
 */
async function update(id, data) {
  const assignments = [];
  const params = [];

  Object.keys(data).forEach((key) => {
    if (UPDATE_ALLOWED_FIELDS.includes(key)) {
      assignments.push(`${quote(key)} = ?`);
      params.push(data[key]);
    }
  });

  if (!assignments.length) return findById(id);

  params.push(id);
  await db.query(`UPDATE \`pages\` SET ${assignments.join(', ')} WHERE \`id\` = ?`, params);

  return findById(id);
}

/**
 * @param {number} id
 * @returns {Promise<boolean>} true jika ada baris yang terhapus
 */
async function remove(id) {
  const result = await db.query('DELETE FROM `pages` WHERE `id` = ?', [id]);
  return result.affectedRows > 0;
}

/**
 * Lookup by `slug` (unique key). This powers the public route `/<slug>`.
 * The column collation is `utf8mb4_general_ci`, so the match is case
 * insensitive (`tentang-Kami` is reachable through `/tentang-kami`).
 *
 * @param {string} slug
 * @returns {Promise<object|null>}
 */
async function findBySlug(slug) {
  const rows = await db.query(
    `SELECT ${SELECT_FIELDS}
       FROM \`pages\` p
      WHERE p.\`slug\` = ?
      LIMIT 1`,
    [slug],
  );
  return rows[0] || null;
}

/**
 * Halaman utama website: `landingPage = 1` yang aktif dan tampil.
 * Dipakai route `/` (lihat `controller/web/page.controller.js` -> `landing`).
 *
 * @returns {Promise<object|null>}
 */
async function findLandingPage() {
  const rows = await db.query(
    `SELECT ${SELECT_FIELDS}
       FROM \`pages\` p
      WHERE p.\`landingPage\` = 1 AND p.\`status\` = 1 AND p.\`presence\` = 1
      ORDER BY p.\`sorting\` ASC, p.\`id\` ASC
      LIMIT 1`,
  );
  return rows[0] || null;
}

/**
 * Lookup by `url` (the public URL segments, e.g. `tentang-kami`).
 * Kept for the legacy `/p/<url>` route; new pages use `slug`.
 *
 * @param {string} url
 * @returns {Promise<object|null>}
 */
async function findByUrl(url) {
  const rows = await db.query(
    `SELECT ${SELECT_FIELDS}
       FROM \`pages\` p
      WHERE p.\`url\` = ?
      LIMIT 1`,
    [url],
  );
  return rows[0] || null;
}

/**
 * Semua halaman yang tampil di navigasi publik (`status = 1`, `presence = 1`).
 * Dipakai `middleware/navigation.middleware.js` untuk membangun menu website.
 *
 * @returns {Promise<Array<object>>}
 */
async function findNavigation() {
  return db.query(
    `SELECT ${SELECT_FIELDS}
       FROM \`pages\` p
      WHERE p.\`status\` = 1 AND p.\`presence\` = 1
      ORDER BY p.\`sorting\` ASC, p.\`id\` ASC`,
  );
}

/**
 * @param {string} url
 * @param {number|null} excludeId
 * @returns {Promise<boolean>}
 */
async function urlExists(url, excludeId = null) {
  const params = [url];
  let sql = 'SELECT `id` FROM `pages` WHERE `url` = ?';

  if (excludeId) {
    sql += ' AND `id` <> ?';
    params.push(excludeId);
  }

  const rows = await db.query(`${sql} LIMIT 1`, params);
  return rows.length > 0;
}

/**
 * @param {string} slug
 * @param {number|null} excludeId
 * @returns {Promise<boolean>}
 */
async function slugExists(slug, excludeId = null) {
  const params = [slug];
  let sql = 'SELECT `id` FROM `pages` WHERE `slug` = ?';

  if (excludeId) {
    sql += ' AND `id` <> ?';
    params.push(excludeId);
  }

  const rows = await db.query(`${sql} LIMIT 1`, params);
  return rows.length > 0;
}

/**
 * @param {number} id
 * @returns {Promise<boolean>} true jika halaman masih punya sub-halaman
 */
async function hasChildren(id) {
  const rows = await db.query(
    'SELECT `id` FROM `pages` WHERE `pagesId` = ? LIMIT 1',
    [id],
  );
  return rows.length > 0;
}

module.exports = {
  findAll,
  findById,
  findBySlug,
  findByUrl,
  findLandingPage,
  findNavigation,
  create,
  update,
  remove,
  urlExists,
  slugExists,
  hasChildren,
};

