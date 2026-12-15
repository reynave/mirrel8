const asyncHandler = require('../../helper/asyncHandler');
const HttpError = require('../../helper/httpError');
const postModel = require('../../model/post.model');
const pageModel = require('../../model/page.model');
const { cleanText } = require('../../helper/sanitize');
const { getPagination, buildMeta } = require('../../helper/pagination');
const { buildNavigation } = require('../../helper/navigation');
const { applyThemeController, buildThemeContext } = require('../../helper/theme');
const { wantsJsonData } = require('../../helper/request');
const { getNavigationRows } = require('../../middleware/navigation.middleware');

/**
 * Menu navigasi untuk locals view. Baris `pages` sudah diambil middleware
 * `loadNavigation` untuk request ini (`res.locals.navigationRows`), jadi tidak
 * ada query tambahan dan view tetap membaca satu objek locals yang sama.
 *
 * @param {import('express').Response} res
 * @returns {Array<object>}
 */
function navigationLocal(res) {
  return buildNavigation(getNavigationRows(res) || []);
}

/**
 * Locals untuk `themes/view/posts.ejs`, lalu dijalankan lewat theme controller
 * `themes/controller/posts.controller.js` (bila ada) sehingga variable custom
 * bisa ditambah tanpa mengubah folder `system/`.
 *
 * Satu bentuk objek dipakai oleh mode daftar (`/post`) maupun mode detail
 * (`/post/:slug`, `/<pageSlug>/<postSlug>`): key yang tidak relevan tetap
 * dikirim sebagai `null`/`[]`/`''`, sehingga view CUKUP memakai nama key
 * langsung (tanpa `typeof` guard) dan tetap satu sumber data.
 *
 * Objek locals yang sama dikirim apa adanya sebagai JSON saat `?data=json`
 * (lihat `wantsJsonData` di `helper/request.js`), tanpa merender EJS.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {{ title: string, post?: object|null, posts?: Array<object>,
 *   page?: object|null, related?: Array<object>, search?: string,
 *   category?: string, pagination?: object|null }} data
 * @returns {Promise<object>}
 */
async function postViewLocals(req, res, data) {
  const locals = {
    title: data.title,
    navigation: navigationLocal(res),
    post: data.post || null,
    posts: data.posts || [],
    page: data.page || null,
    related: data.related || [],
    search: data.search || '',
    category: data.category || '',
    pagination: data.pagination || null,
    // Login state copied into locals so theme controllers can destructure it
    // directly (`const { login } = locals || {}`) like any other local.
    login: Boolean(res && res.locals && res.locals.login),
  };

  return applyThemeController('posts', locals, buildThemeContext(req, res));
}

/**
 * Cari halaman publik dari segmen pertama URL: `slug` lebih dulu, lalu `url`
 * lama. Halaman harus aktif (`status = 1`) dan tampil (`presence = 1`).
 *
 * @param {string} identifier
 * @returns {Promise<object>}
 */
async function findPublicPage(identifier) {
  const key = String(identifier || '').trim().replace(/^\/+|\/+$/g, '');
  const page = key
    ? (await pageModel.findBySlug(key)) || (await pageModel.findByUrl(key))
    : null;

  if (!page || page.status !== 1 || page.presence !== 1) {
    throw new HttpError(404, 'Halaman tidak ditemukan');
  }

  return page;
}

/**
 * Post lain di halaman yang sama (maksimal 3), untuk blok "Post lain".
 *
 * @param {number|null} pagesId
 * @param {number} excludeId
 * @returns {Promise<Array<object>>}
 */
async function findRelated(pagesId, excludeId) {
  if (!pagesId) return [];

  const { rows } = await postModel.findAll({
    limit: 4,
    offset: 0,
    status: 1,
    pagesId,
  });

  return rows.filter((item) => item.id !== excludeId).slice(0, 3);
}

/**
 * GET /post
 * Daftar post published + pencarian + pagination.
 * Konten berada di tabel `post`, navigasinya dari tabel `pages`.
 */
const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPagination(req.query, { defaultLimit: 6, maxLimit: 24 });
  const search = cleanText(req.query.search || '');
  const category = cleanText(req.query.category || '').slice(0, 250);

  const { rows, total } = await postModel.findAll({
    limit,
    offset,
    status: 1,
    search,
    category,
  });

  const locals = await postViewLocals(req, res, {
    title: 'Post',
    posts: rows,
    search,
    category,
    pagination: buildMeta({ page, limit, total }),
  });

  // Mode data: `?data=json` menampilkan seluruh locals halaman sebagai JSON.
  if (wantsJsonData(req)) {
    return res.json(locals);
  }

  return res.render('posts', locals);
});

/**
 * GET /post/:slug
 * Detail post (hanya yang published untuk pengunjung), plus halaman induk dan
 * post lain dari halaman yang sama.
 */
const detail = asyncHandler(async (req, res) => {
  const post = await postModel.findBySlug(req.params.slug);

  if (!post || post.status !== 1) {
    throw new HttpError(404, 'Post tidak ditemukan');
  }

  const page = post.pagesId ? await pageModel.findById(post.pagesId) : null;
  const related = await findRelated(post.pagesId, post.id);

  const locals = await postViewLocals(req, res, {
    title: post.title,
    post,
    page: page && page.status === 1 && page.presence === 1 ? page : null,
    related,
  });

  // Mode data: `?data=json` menampilkan seluruh locals halaman sebagai JSON.
  if (wantsJsonData(req)) {
    return res.json(locals);
  }

  return res.render('posts', locals);
});

/**
 * GET /<pageSlug>/<postSlug>
 * URL kanonik konten: segmen pertama = `pages.slug`, segmen kedua = `post.slug`
 * milik halaman tersebut (`post.pagesId = pages.id`). Post dari halaman lain
 * atau post yang belum published dianggap tidak ada (404).
 */
const detailByPage = asyncHandler(async (req, res) => {
  const page = await findPublicPage(req.params.pageSlug);
  const post = await postModel.findBySlug(req.params.postSlug, { pagesId: page.id });

  if (!post || post.status !== 1) {
    throw new HttpError(404, 'Post tidak ditemukan');
  }

  const related = await findRelated(page.id, post.id);

  const locals = await postViewLocals(req, res, {
    title: post.title,
    post,
    page,
    related,
  });

  // Mode data: `?data=json` menampilkan seluruh locals halaman sebagai JSON.
  if (wantsJsonData(req)) {
    return res.json(locals);
  }

  return res.render('posts', locals);
});

module.exports = { list, detail, detailByPage };
