const postModel = require('../model/post.model');
const { slugify } = require('./slug');

/**
 * Helper `context.post(key, options)` untuk theme controller.
 *
 * Mengembalikan SATU baris `post` (object) atau `null` bila database belum siap.
 * Key dicari sebagai slug URL:
 * - angka / `options.by = 'id'` -> `post.id` (tidak auto-insert)
 * - `options.by = 'category'` -> post pertama dengan `category = key`
 * - default / `options.by = 'slug'` -> `slug` persis, lalu `slugify(key)`.
 *   Bila belum ada, helper otomatis INSERT satu post default dengan slug URL
 *   tersebut (`title` = key, `h1` = title, `status` = 1, `pagesId` = 0) lalu
 *   mengembalikan baris yang baru dibuat.
 *
 * Hanya post aktif (`status = 1`) yang dikembalikan secara default; kirim
 * `{ status: null }` untuk mengabaikan status. `options.pagesId` membatasi ke
 * halaman tertentu. Untuk banyak post pakai `context.post.all(options)`.
 *
 * Contoh:
 *   const post = await context.post('sampel_post'); // slug URL -> sampel-post
 *   const post = await context.post(9);             // by id
 *   const post = await context.post('panduan', { by: 'category' });
 *   const daftar = await context.post.all({ limit: 6, category: 'berita' });
 */
async function post(key, options = {}) {
  if (key === null || key === undefined) return null;

  const opts = options && typeof options === 'object' ? options : {};
  const text = String(key).trim();
  if (!text) return null;

  const by = String(opts.by || '').trim().toLowerCase();
  const status = opts.status === undefined ? 1 : opts.status;
  const pagesId = opts.pagesId === undefined ? null : opts.pagesId;
  const isNumeric = /^\d+$/.test(text);
  const matchStatus = (row) => status === null || Number(row.status) === Number(status);
  const matchPage = (row) => pagesId === null || Number(row.pagesId) === Number(pagesId);

  try {
    if (by === 'id' || (!by && isNumeric)) {
      if (!isNumeric) return null;
      const row = await postModel.findById(Number(text));
      return row && matchStatus(row) && matchPage(row) ? row : null;
    }

    if (by === 'category') {
      const { rows } = await postModel.findAll({
        limit: 1,
        offset: 0,
        status,
        pagesId,
        category: text,
      });
      return rows[0] || null;
    }

    // Key adalah konsep slug URL: cari slug persis lalu slugify(key).
    // Underscore diperlakukan seperti spasi supaya `sampel_post` -> `sampel-post`.
    const slug = slugify(text.replace(/_+/g, '-')) || 'post';
    const candidates = text === slug ? [text] : [text, slug];

    for (const candidate of candidates) {
      const row = await postModel.findBySlug(candidate, { pagesId });
      if (row) return matchStatus(row) ? row : null;
    }

    // Belum ada: auto-insert post default memakai slug URL tersebut.
    const title = opts.title !== undefined && opts.title !== null ? String(opts.title) : text;
    const insertStatus = status === null || status === undefined ? 1 : status;
    const insertPagesId = pagesId === null || pagesId === undefined || pagesId === ''
      ? 0
      : pagesId;

    await postModel.createIfMissing({
      usersGroupId: opts.usersGroupId === undefined ? 0 : opts.usersGroupId,
      pagesId: insertPagesId,
      category: opts.category === undefined || opts.category === null ? '' : String(opts.category),
      slug,
      title,
      h1: opts.h1 === undefined || opts.h1 === null ? title : String(opts.h1),
      content: opts.content === undefined || opts.content === null ? '' : String(opts.content),
      sorting: opts.sorting === undefined ? 999 : opts.sorting,
      status: insertStatus,
      inputBy: opts.inputBy === undefined ? 1 : opts.inputBy,
      updateBy: opts.updateBy === undefined ? 1 : opts.updateBy,
    });

    const row = await postModel.findBySlug(slug, { pagesId });
    return row && matchStatus(row) ? row : null;
  } catch (error) {
    return null;
  }
}

/**
 * Daftar post untuk theme controller (`context.post.all(options)`).
 * Options mengikuti `postModel.findAll` (`limit`, `offset`, `status`,
 * `pagesId`, `usersGroupId`, `category`, `search`). Default `status = 1`.
 * Database error -> array kosong.
 *
 * @param {object} [options]
 * @returns {Promise<Array<object>>}
 */
post.all = async function all(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};

  try {
    const { rows } = await postModel.findAll({
      limit: 20,
      offset: 0,
      status: 1,
      ...opts,
    });
    return rows;
  } catch (error) {
    return [];
  }
};

module.exports = post;
