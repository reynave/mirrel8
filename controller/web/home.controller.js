const asyncHandler = require('../../helper/asyncHandler');
const pageModel = require('../../model/page.model');
const postModel = require('../../model/post.model');
const { buildNavigation } = require('../../helper/navigation');
const { getNavigationRows } = require('../../middleware/navigation.middleware');
const pageController = require('./page.controller');

/**
 * GET /
 * URL utama mengikuti `pages` yang bertanda `landingPage = 1` (aktif & tampil).
 * Halaman tersebut dirender lewat `pageController.renderPage`, jadi templatenya
 * mengikuti kolom `pages.themes` (`home` -> `view/home.ejs`, kosong -> `view/pages.ejs`).
 * Jika belum ada landing page (atau database belum siap), tampilkan `view/home.ejs`
 * agar website tetap bisa dibuka dan menampilkan panduan instalasi.
 */
const home = asyncHandler(async (req, res) => {
  let databaseError = null;

  try {
    const landingPage = await pageModel.findLandingPage();

    if (landingPage) {
      return pageController.renderPage(req, res, landingPage);
    }
  } catch (error) {
    databaseError = 'Data halaman belum dapat dimuat. Pastikan MySQL berjalan, lalu jalankan "npm run db:setup".';
    console.error('[WEB] Gagal memuat landing page (pages.landingPage = 1):', error.code || error.message);
  }

  let posts = [];

  if (!databaseError) {
    try {
      const { rows } = await postModel.findAll({ limit: 3, offset: 0, status: 1 });
      posts = rows;
    } catch (error) {
      databaseError = 'Data post belum dapat dimuat. Pastikan MySQL berjalan, lalu jalankan "npm run db:setup".';
      console.error('[WEB] Gagal memuat post untuk halaman home:', error.code || error.message);
    }
  }

  return res.render('home', {
    title: 'Selamat Datang',
    databaseError,
    // Data DB tetap satu sumber: baris navigasi hasil `loadNavigation` untuk
    // request ini, bukan query baru.
    navigation: buildNavigation(getNavigationRows(res) || []),
    posts,
  });
});

module.exports = { home };
