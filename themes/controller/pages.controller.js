/**
 * Theme controller untuk themes/view/pages.ejs
 *
 * Dipakai halaman `/<slug>` dan landing page yang tidak memakai tema `home`
 * (juga tema custom yang filenya belum ada dan fallback ke pages.ejs).
 * `locals` berisi variable bawaan dari system; file ini mengembalikan variable
 * yang dipakai view dan menjadi tempat menambah variable custom (query manual)
 * tanpa mengubah folder system/.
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
 * Return object digabung ke locals (boleh menimpa nilai bawaan).
 */
module.exports = async function pagesController(locals, context) {
  const {
    title = '',
    page = null,
    theme = 'pages',
    databaseError = null,
    navigation = [],
    posts = [],
    breadcrumb = [],
    children = [],
    pagination = null,
  } = locals || {};

  // Contoh variable custom (query manual) - hapus komentar untuk memakai:
  // const rows = await context.db.query(
  //   'SELECT COUNT(*) AS total FROM `post` WHERE `pagesId` = ? AND `status` = 1',
  //   [page ? page.id : 0],
  // );
  // const totalPagePosts = Number(rows[0] ? rows[0].total : 0);

  return {
    // Variable bawaan yang dipakai themes/view/pages.ejs
    title,
    page,
    theme,
    databaseError,
    navigation,
    posts,
    breadcrumb,
    children,
    pagination,

    // Variable custom tambahan
    // totalPagePosts,
  };
};
