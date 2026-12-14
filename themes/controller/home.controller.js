/**
 * Theme controller untuk themes/view/home.ejs
 *
 * Dipanggil system setiap kali themes/view/home.ejs dirender (termasuk saat
 * database belum siap). `locals` berisi variable bawaan yang sudah disiapkan
 * system; file ini mengembalikan variable yang dipakai view dan menjadi tempat
 * menambah variable custom (termasuk query database manual) tanpa mengubah
 * folder system/.
 *
 * Parameter:
 * - locals  : variable bawaan system -> title, page, theme, databaseError,
 *             navigation, posts, breadcrumb, children, pagination
 * - context : { req, res, params, query, db, label, post, widgets, models, helpers }
 *             - db.query(sql, params) -> array baris (mysql2 pool.query)
 *             - label(name, fallback) -> content label dari tabel `label`
 *               (auto-insert bila belum ada; row(name) -> { id, name, content, href },
 *               all() -> { name: content })
 *             - post(key, options) -> satu post (object) by slug URL; otomatis
 *               di-insert dengan slug URL bila belum ada; post.all(options) -> array post
 *             - widgets(category, options) -> array widget aktif untuk category
 *               (otomatis insert widget default bila category belum punya data)
 *             - models.label / page / post / user / widget -> query siap pakai
 *             - helpers.format / sanitize / slug / pagination / navigation / label / post / widgets
 *
 * Variable global dari res.locals tetap otomatis tersedia di EJS: currentPath,
 * year, appName, formatDate, truncate, plainText, pageHref, postHref,
 * sessionUser, login (true bila session login aktif, false bila tamu).
 *
 * Return object digabung ke locals (boleh menimpa nilai bawaan). File ini
 * berjalan di server, jadi perlakukan seperti kode backend biasa.
 */
module.exports = async function homeController(locals, context) {
  const {
    title = 'Selamat Datang',
    databaseError = null,
    navigation = [],
    posts = [],
    login = Boolean(context.res && context.res.locals && context.res.locals.login),
  } = locals || {};

  // Status login global (res.locals.login dari server.js): true bila session
  // login website aktif, false bila tamu. Dikembalikan agar tersedia di locals view.

  // Contoh variable custom (query manual) - hapus komentar untuk memakai:
  // const rows = await context.db.query(
  //   'SELECT COUNT(*) AS total FROM `post` WHERE `status` = 1',
  // );
  // const totalPosts = Number(rows[0] ? rows[0].total : 0);

  // Ambil label dari tabel `label` berdasarkan kolom `name`.
  // Bila `site_name` belum ada, baris otomatis di-insert dengan content 'MIRREL 9'.
  // Bila fallback tidak diisi (`context.label('site_name')`), content = 'site_name'.
  // Bila database belum siap, 'MIRREL 9' tetap dikembalikan tanpa insert.
  const sample1 = await context.label('site_name', 'MIRREL 9');
  const sample2 = await context.label('site_name2', 'MIRREL 9');

  // Satu post (object): dicari by slug URL (`sampel_post` -> `sampel-post`).
  // Bila belum ada, post otomatis di-insert dengan slug URL tersebut.
  const post = await context.post('sampel_post');
  // Semua widget aktif dengan category `categories` (array).
  // Bila category belum ada, satu widget default otomatis di-insert.
  const widgets = await context.widgets('categories');

  // Variasi lain:
  const site_name = await context.label.row('site_name'); // { id, name, content, href } | null
  // const semuaLabel = await context.label.all();              // { site_name: '...', ... }
  // const semuaPost = await context.post.all({ limit: 6, category: 'pengumuman' });
  // const widgetHalaman = await context.widgets('sidebar', { pagesId: 10 });

  return {
    // Variable bawaan yang dipakai themes/view/home.ejs
    login,
    title,
    databaseError,
    navigation,
    posts,
    sample1,
    sample2,
    site_name,
    post,
    widgets, 
  };
};
