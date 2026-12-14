const db = require('./db');

/**
 * Model untuk tabel `label`: teks/label UI yang disimpan di database.
 * Kolom mengikuti `database/schema.sql`: `id`, `name`, `content`, `href`.
 * Query utama untuk baca; `createIfMissing` / `fillEmptyContent` dipakai
 * helper `label(name, fallback)` untuk auto-seed label default.
 */

const SELECT_FIELDS = '`id`, `name`, `content`, `href`';

/**
 * Semua label, urut `id`.
 *
 * @returns {Promise<Array<{ id: number, name: string, content: string, href: string }>>}
 */
async function findAll() {
  return db.query(`SELECT ${SELECT_FIELDS} FROM \`label\` ORDER BY \`id\` ASC`);
}

/**
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const rows = await db.query(
    `SELECT ${SELECT_FIELDS} FROM \`label\` WHERE \`id\` = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Cari satu label berdasarkan `name` (nama tidak dijamin unik di skema,
 * jadi ambil baris pertama berdasarkan `id`).
 *
 * @param {string} name
 * @returns {Promise<object|null>}
 */
async function findByName(name) {
  const key = String(name == null ? '' : name).trim();
  if (!key) return null;

  const rows = await db.query(
    `SELECT ${SELECT_FIELDS} FROM \`label\` WHERE \`name\` = ? ORDER BY \`id\` ASC LIMIT 1`,
    [key],
  );
  return rows[0] || null;
}

/**
 * Insert label baru hanya bila `name` belum ada. Kondisi `NOT EXISTS` mencegah
 * duplikat saat beberapa request datang bersamaan (kolom `name` belum punya
 * unique index di schema).
 *
 * @param {string} name
 * @param {string} [content]
 * @param {string} [href]
 * @returns {Promise<boolean>} true jika baris baru dibuat
 */
async function createIfMissing(name, content = '', href = '') {
  const key = String(name == null ? '' : name).trim();
  if (!key) return false;

  const result = await db.query(
    `INSERT INTO \`label\` (\`name\`, \`content\`, \`href\`)
     SELECT ?, ?, ?
       FROM DUAL
      WHERE NOT EXISTS (SELECT 1 FROM \`label\` WHERE \`name\` = ?)`,
    [
      key,
      content == null ? '' : String(content),
      href == null ? '' : String(href),
      key,
    ],
  );

  return result.affectedRows > 0;
}

/**
 * Isi `content` baris label yang masih kosong (tidak menimpa isi yang ada).
 *
 * @param {number} id
 * @param {string} content
 * @returns {Promise<boolean>} true jika baris diubah
 */
async function fillEmptyContent(id, content) {
  const result = await db.query(
    "UPDATE `label` SET `content` = ? WHERE `id` = ? AND (`content` IS NULL OR TRIM(`content`) = '')",
    [content == null ? '' : String(content), id],
  );

  return result.affectedRows > 0;
}

module.exports = {
  findAll,
  findById,
  findByName,
  createIfMissing,
  fillEmptyContent,
};
