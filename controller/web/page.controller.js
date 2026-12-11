const asyncHandler = require('../../helper/asyncHandler');
const HttpError = require('../../helper/httpError');
const pageModel = require('../../model/page.model');
const postModel = require('../../model/post.model');
const { getPagination, buildMeta } = require('../../helper/pagination');
const { findBreadcrumb, buildNavigation, pageHref } = require('../../helper/navigation');
const { resolvePageView } = require('../../helper/theme');
const { wantsJsonData } = require('../../helper/request');
const { getNavigationRows } = require('../../middleware/navigation.middleware');

const MAX_LIMIT = 24;

/**
 * Pengunjung hanya boleh membuka halaman aktif (`status = 1`) dan tampil
 * (`presence = 1`); selain itu dianggap tidak ada (404).
 *
 * @param {object|null} page
 * @returns {object}
 */
function assertPublicPage(page) {
  if (!page || page.status !== 1 || page.presence !== 1) {
    throw new HttpError(404, 'Halaman tidak ditemukan');
  }

  return page;
}

/**
 * Cari halaman dari identifier URL: `slug` lebih dulu (URL baru `/<slug>`),
 * lalu `url` lama (`/p/<url>`) supaya data lama tetap terbuka.
 *
 * @param {string} identifier - segmen URL tanpa garis miring di ujung
 * @returns {Promise<object|null>}
 */
async function resolvePage(identifier) {
  const key = String(identifier || '').trim().replace(/^\/+|\/+$/g, '');
  if (!key) return null;

  return (await pageModel.findBySlug(key)) || (await pageModel.findByUrl(key));
}

/**
 * Render halaman memakai template sesuai kolom `pages.themes`:
 * - `home` -> `view/home.ejs`, `foo` -> `view/foo.ejs`;
 * - kosong / tema tidak punya file -> `view/pages.ejs` (default halaman).
 * Resolusinya ada di `helper/theme.js` (`resolvePageView`).
 *
 * Semua data dari database dikumpulkan dalam satu objek `locals` yang dipakai
 * view (dan dikirim apa adanya saat `?data=json`):
 * `page`, `posts`, `navigation`, `breadcrumb`, `children`, `pagination`.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {object} page
 * @returns {Promise<void>}
 */
async function renderPage(req, res, page) {
  const { page: currentPage, limit, offset } = getPagination(req.query, {
    defaultLimit: 10,
    maxLimit: MAX_LIMIT,
  });

  const { rows, total } = await postModel.findAll({
    limit,
    offset,
    status: 1,
    pagesId: page.id,
  });

  // Baris navigasi sudah diambil middleware `loadNavigation` untuk request ini
  // (`res.locals.navigationRows`), jadi tidak ada query kedua ke tabel `pages`.
  const navigationRows = getNavigationRows(res) || await pageModel.findNavigation();
  const view = resolvePageView(page.themes, req.app.get('views'));
  console.log(`Render halaman ${page.name} (${page.slug}) dengan tema "${view}"`, page);

  const locals = {
    title: page.name,
    page,
    theme: view,
    databaseError: null,
    navigation: buildNavigation(navigationRows),
    posts: rows,
    breadcrumb: findBreadcrumb(navigationRows, page),
    children: navigationRows.filter((item) => item.pagesId === page.id),
    pagination: buildMeta({ page: currentPage, limit, total }),
  };

  // Mode data: `?data=json` menampilkan seluruh locals halaman sebagai JSON.
  if (wantsJsonData(req)) {
    return res.json(locals);
  }

  return res.render(view, locals);
}

/**
 * GET /<slug>
 * Halaman navigator: `pages.slug` cocok dengan segmen pertama URL
 * (`/berita`, `/tentang-kami`). Halaman `landingPage = 1` dirender oleh `/`.
 */
const detail = asyncHandler(async (req, res) => {
  
  const page = assertPublicPage(await resolvePage(req.params.pageSlug));

  return renderPage(req, res, page);
});

/**
 * GET /p/<url>
 * URL lama (kolom `pages.url`) diarahkan permanen ke URL baru `/<slug>`.
 * Route-nya regex, jadi `req.params[0]` berisi seluruh path yang cocok.
 */
const legacy = asyncHandler(async (req, res) => {
  const matched = req.params[0] || req.path;
  let decoded = matched;

  try {
    decoded = decodeURIComponent(matched);
  } catch (error) {
    decoded = matched;
  }

  const identifier = decoded
    .replace(/^\/+/, '')
    .replace(/^p\/+/, '')
    .replace(/\/+$/, '');

  const page = assertPublicPage(await resolvePage(identifier));

  return res.redirect(301, pageHref(page));
});

module.exports = { detail, legacy, renderPage, resolvePage };
