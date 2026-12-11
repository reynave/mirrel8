const express = require('express');
const homeController = require('../../controller/web/home.controller');
const postController = require('../../controller/web/post.controller');
const pageController = require('../../controller/web/page.controller');
const authRouter = require('./auth.router');
const { loadNavigation } = require('../../middleware/navigation.middleware');
const { loadSessionUser } = require('../../middleware/session.middleware');

const router = express.Router();

// Status login website (req.session.user -> res.locals.sessionUser) untuk semua view
router.use(loadSessionUser);

// Menu navigasi (tabel pages) tersedia di semua view website
router.use(loadNavigation);

// Autentikasi website berbasis session: /login, /logout, /akun
// Wajib didaftarkan sebelum catch-all /:pageSlug agar "login" tidak dicari sebagai slug halaman.
router.use('/', authRouter);

// Halaman utama -> pages where landingPage = 1 (fallback: view/home.ejs)
router.get('/', homeController.home);

// Konten: daftar & detail post (tabel post) - URL lama/umum, tetap dipertahankan
router.get('/post', postController.list);
router.get('/post/:slug', postController.detail);

 
// URL lama halaman navigator: /p/<url> -> redirect permanen ke /<slug>
router.get(/^\/p\/.+$/, pageController.legacy);

// Konten per halaman: /<pageSlug>/<postSlug>
// contoh: /berita/panduan-cepat-rest-api-dengan-jwt
router.get('/:pageSlug/:postSlug', postController.detailByPage);

// Halaman navigator: /<slug> (pages where slug = ...)
// contoh: /berita, /tentang-kami. Didaftarkan paling akhir karena menangkap
// satu segmen apa pun; slug "post", "artikel", "p", "login", "logout", dan
// "akun" sudah dipakai route di atas sehingga tidak boleh jadi slug halaman.
router.get('/:pageSlug', pageController.detail);

module.exports = router;
