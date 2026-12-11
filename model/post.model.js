const db = require('./db');

/**
 * Model untuk tabel `post` (konten yang menempel pada satu halaman).
 * Nama kolom memakai camelCase sehingga selalu dibungkus backtick di SQL.
 *
 * Relasi: `post`.`pagesId` -> `pages`.`id` (1 halaman punya banyak post).
 * Setiap SELECT ikut membawa `pageSlug` (dari `pages`.`slug`) supaya view bisa
 * membangun URL kanonik `/<pageSlug>/<postSlug>`.
 */

const COLUMNS = [
  'id', 'usersGroupId', 'pagesId', 'category', 'slug', 'title',
  'h1', 'h2', 'h3', 'h4', 'h5', 'img',
  'publishedDate', 'content', 'sorting', 'status',
  'inputDate', 'updateDate', 'inputBy', 'updateBy',
];

/** Nama kolom camelCase wajib dibungkus backtick di MySQL. */
const quote = (column) => `\`${column}\``;

const SELECT_FIELDS = COLUMNS.map((column) => `p.${quote(column)}`).join(',\n  ');

/** SELECT + slug halaman induk, dipakai untuk URL `/<pageSlug>/<postSlug>`. */
const SELECT_FIELDS_WITH_PAGE = `${SELECT_FIELDS},\n  pg.\`slug\` AS pageSlug`;

/** JOIN halaman induk; LEFT JOIN supaya post tanpa halaman tetap terbaca. */
const FROM_WITH_PAGE = '`post` p LEFT JOIN `pages` pg ON pg.`id` = p.`pagesId`';

const INSERT_FIELDS = [
  'usersGroupId', 'pagesId', 'category', 'slug', 'title',
  'h1', 'h2', 'h3', 'h4', 'h5', 'img',
  'publishedDate', 'content', 'sorting', 'status',
  'inputBy', 'updateBy',
];

const UPDATE_ALLOWED_FIELDS = [...INSERT_FIELDS, 'updateDate'];

/**
 * Daftar post dengan filter, pencarian, dan pagination.
 * Urutan: `sorting` ASC, lalu `publishedDate` terbaru lebih dulu.
 *
 * @param {{
 *   limit?: number, offset?: number,
 *   status?: number|null, pagesId?: number|null,
 *   usersGroupId?: number|null, category?: string, search?: string
 * }} options
 * @returns {Promise<{ rows: Array<object>, total: number }>}
 */
async function findAll({
  limit = 10,
  offset = 0,
  status = null,
  pagesId = null,
  usersGroupId = null,
  category = '',
  search = '',
} = {}) {
  const conditions = [];
  const params = [];

  if (status !== null && status !== undefined) {
    conditions.push('p.`status` = ?');
    params.push(status);
  }

  if (pagesId !== null && pagesId !== undefined) {
    conditions.push('p.`pagesId` = ?');
    params.push(pagesId);
  }

  if (usersGroupId !== null && usersGroupId !== undefined) {
    conditions.push('p.`usersGroupId` = ?');
    params.push(usersGroupId);
  }

  if (category) {
    conditions.push('p.`category` = ?');
    params.push(category);
  }

  if (search) {
    conditions.push('(p.`title` LIKE ? OR p.`slug` LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRows = await db.query(
    `SELECT COUNT(*) AS total FROM \`post\` p ${whereClause}`,
    params,
  );

  const rows = await db.query(
    `SELECT ${SELECT_FIELDS_WITH_PAGE}
       FROM ${FROM_WITH_PAGE}
       ${whereClause}
      ORDER BY p.\`sorting\` ASC, p.\`publishedDate\` DESC, p.\`id\` DESC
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
    `SELECT ${SELECT_FIELDS_WITH_PAGE}
       FROM ${FROM_WITH_PAGE}
      WHERE p.\`id\` = ?
      LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Lookup by `slug` (unique key). Dipakai halaman web `/post/:slug` dan
 * `/<pageSlug>/<postSlug>`; kirim `pagesId` untuk memastikan post benar-benar
 * milik halaman pada parameter pertama URL.
 *
 * @param {string} slug
 * @param {{ pagesId?: number }} [options]
 * @returns {Promise<object|null>}
 */
async function findBySlug(slug, { pagesId = null } = {}) {
  const params = [slug];
  let sql = `SELECT ${SELECT_FIELDS_WITH_PAGE}
       FROM ${FROM_WITH_PAGE}
      WHERE p.\`slug\` = ?`;

  if (pagesId !== null && pagesId !== undefined) {
    sql += ' AND p.`pagesId` = ?';
    params.push(pagesId);
  }

  const rows = await db.query(`${sql} LIMIT 1`, params);
  return rows[0] || null;
}

/**
 * Jumlah post milik satu halaman. Dipakai `pageController.remove` untuk menolak
 * penghapusan halaman yang masih memiliki post (relasi 1-to-many).
 *
 * @param {number} pagesId
 * @returns {Promise<number>}
 */
async function countByPage(pagesId) {
  const rows = await db.query(
    'SELECT COUNT(*) AS total FROM `post` WHERE `pagesId` = ?',
    [pagesId],
  );
  return Number(rows[0] ? rows[0].total : 0);
}

/**
 * @param {{ usersGroupId?: number, pagesId?: number, category?: string, slug: string,
 *   title: string, h1?: string, h2?: string, h3?: string, h4?: string, h5?: string,
 *   img?: string, publishedDate?: Date|string, content?: string, sorting?: number,
 *   status?: number, inputBy?: number, updateBy?: number }} data
 * @returns {Promise<object>}
 */
async function create(data) {
  const columns = INSERT_FIELDS.map(quote).join(', ');
  const placeholders = INSERT_FIELDS.map(() => '?').join(', ');
  const params = INSERT_FIELDS.map((field) => (data[field] === undefined ? null : data[field]));

  const result = await db.query(
    `INSERT INTO \`post\` (${columns}) VALUES (${placeholders})`,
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
  await db.query(`UPDATE \`post\` SET ${assignments.join(', ')} WHERE \`id\` = ?`, params);

  return findById(id);
}

/**
 * @param {number} id
 * @returns {Promise<boolean>} true jika ada baris yang terhapus
 */
async function remove(id) {
  const result = await db.query('DELETE FROM `post` WHERE `id` = ?', [id]);
  return result.affectedRows > 0;
}

/**
 * `post`.`slug` ber-unique key, jadi controller memakai ini untuk menambah
 * akhiran -2, -3, ... sebelum INSERT/UPDATE.
 *
 * @param {string} slug
 * @param {number|null} excludeId
 * @returns {Promise<boolean>}
 */
async function slugExists(slug, excludeId = null) {
  const params = [slug];
  let sql = 'SELECT `id` FROM `post` WHERE `slug` = ?';

  if (excludeId) {
    sql += ' AND `id` <> ?';
    params.push(excludeId);
  }

  const rows = await db.query(`${sql} LIMIT 1`, params);
  return rows.length > 0;
}

module.exports = {
  findAll,
  findById,
  findBySlug,
  countByPage,
  create,
  update,
  remove,
  slugExists,
};
