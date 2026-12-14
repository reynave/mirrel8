const db = require('./db');

/**
 * Model generik untuk REST API CMS global (`/api/v1/cms`).
 *
 * Hanya tabel dengan kolom `content` yang terdaftar di sini yang boleh
 * dibaca/diubah lewat endpoint generik. Alias bentuk jamak (`posts`, `widgets`,
 * `labels`) diterima supaya view bisa memakai nama yang sama dengan endpoint
 * khususnya (mis. `mirrel-data-json="{table:'posts'}"`).
 */

const TABLES = [
  {
    key: 'post',
    table: 'post',
    label: 'Post',
    aliases: ['post', 'posts'],
    touchUpdate: true,
  },
  {
    key: 'widget',
    table: 'widget',
    label: 'Widget',
    aliases: ['widget', 'widgets'],
    touchUpdate: true,
  },
  {
    key: 'label',
    table: 'label',
    label: 'Label',
    aliases: ['label', 'labels'],
    touchUpdate: false,
  },
];

const ALIASES = new Map();
TABLES.forEach((config) => {
  config.aliases.forEach((alias) => ALIASES.set(alias, config));
});

/** Nama kolom camelCase wajib dibungkus backtick di MySQL. */
const quote = (column) => `\`${column}\``;

/**
 * Cari konfigurasi tabel dari nama atau alias (case-insensitive).
 *
 * @param {*} value - nama tabel/alias, mis. "posts"
 * @returns {{ key: string, table: string, label: string, aliases: string[],
 *   touchUpdate: boolean }|null}
 */
function resolveTable(value) {
  const key = String(value == null ? '' : value).trim().toLowerCase();
  return ALIASES.get(key) || null;
}

/**
 * Daftar tabel yang didukung editor CMS (untuk `GET /api/v1/cms`).
 *
 * @returns {Array<{ key: string, table: string, label: string, aliases: string[],
 *   contentField: string }>}
 */
function supportedTables() {
  return TABLES.map(({ key, table, label, aliases }) => ({
    key,
    table,
    label,
    aliases: [...aliases],
    contentField: 'content',
  }));
}

/**
 * Ambil satu record CMS berdasarkan id.
 *
 * @param {string} tableName - nama tabel atau alias
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(tableName, id) {
  const config = resolveTable(tableName);
  if (!config) return null;

  const rows = await db.query(
    `SELECT * FROM ${quote(config.table)} WHERE \`id\` = ? LIMIT 1`,
    [id],
  );

  return rows[0] || null;
}

/**
 * Update kolom `content` saja. Tabel `post`/`widget` juga mencatat
 * `updateBy` + `updateDate`; tabel `label` tidak punya kolom audit.
 *
 * @param {string} tableName - nama tabel atau alias
 * @param {number} id
 * @param {string} content - HTML yang sudah dibersihkan `cleanHtml()`
 * @param {number} [userId] - user yang menyimpan (req.user.id)
 * @returns {Promise<object|null>} record terbaru atau null bila tabel tidak didukung
 */
async function updateContent(tableName, id, content, userId = 0) {
  const config = resolveTable(tableName);
  if (!config) return null;

  const assignments = ['`content` = ?'];
  const params = [content];

  if (config.touchUpdate) {
    assignments.push('`updateBy` = ?', '`updateDate` = NOW()');
    params.push(userId);
  }

  params.push(id);
  await db.query(
    `UPDATE ${quote(config.table)} SET ${assignments.join(', ')} WHERE \`id\` = ?`,
    params,
  );

  return findById(config.key, id);
}

module.exports = {
  supportedTables,
  resolveTable,
  findById,
  updateContent,
};
