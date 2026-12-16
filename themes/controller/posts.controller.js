/**
 * Theme controller for themes/view/posts.ejs
 *
 * Used by both the list route (`/post`) and the detail routes
 * (`/post/:slug`, `/<pageSlug>/<postSlug>`). `locals` holds the built-in
 * system variables; this file returns the variables used by the view and is
 * the place to add custom variables (manual queries) without touching the
 * system/ folder.
 *
 * Parameters:
 * - locals  : built-in system variables -> title, navigation, post, posts, page,
 *             related, search, category, pagination, login (Boolean, true when
 *             a login session is active)
 * - context : { req, res, params, query, db, label, post, widgets, models, helpers }
 *             - db.query(sql, params) -> array of rows (mysql2 pool.query)
 *             - label(name, fallback) -> label content from the `label` table
 *               (auto-inserts when missing; row(name) -> { id, name, content, href },
 *               all() -> { name: content })
 *             - post(key, options) -> one post (object) by URL slug; auto-inserts
 *               with the URL slug when missing; post.all(options) -> array of posts
 *             - widgets(category, options) -> array of active widgets for a category
 *               (auto-inserts a default widget when the category has no data yet)
 *             - models.label / page / post / user / widget -> ready-to-use queries
 *             - helpers.format / sanitize / slug / pagination / navigation / label / post / widgets / editor
 *
 * Global variables from res.locals are still automatically available in EJS:
 * currentPath, year, appName, formatDate, truncate, plainText, pageHref,
 * postHref, sessionUser, login (true when a login session is active, false for guests).
 *
 * The returned object is merged into locals (it may override built-in values).
 *
 * Post editor fields depend on the login state. `dataReturn` keeps the original
 * `post`; the global `asLogin(dataReturn)` function then parses `login` (source:
 * `system/helper/editor.js`, registered as `global.asLogin` in `server.js:21`;
 * see `themes/controller/README.md`):
 * - login = true  -> returns `dataReturn` with `post.content` replaced by the
 *   full Quill widget markup (`quill-editor.ejs`) and `post.title` + `post.h1`..
 *   `post.h6` replaced by inline contenteditable widget markup
 *   (`contenteditable.ejs`), so every editor renders on the HTML page AND in
 *   `?data=json`. `themes/view/posts.ejs` only prints `post[field]`.
 * - login = false -> returns `dataReturn` as-is (original field values).
 */
module.exports = async function postsController(locals, context) {
  const {
    title = 'Post',
    post = null,
    posts = [],
    page = null,
    related = [],
    search = '',
    category = '',
    pagination = null,
    navigation = [],
    // `login` comes from postViewLocals (system); the context fallback keeps
    // this controller working when locals are built manually.
    login = Boolean(context && context.res && context.res.locals && context.res.locals.login),
  } = locals || {};

  // Example custom variable (manual query) - uncomment to use:
  // const rows = await context.db.query(
  //   'SELECT `category`, COUNT(*) AS total FROM `post` WHERE `status` = 1 GROUP BY `category`',
  // );
  // const categories = rows;

  const dataReturn = {
    // Built-in variables used by themes/view/posts.ejs
    title,
    // Keep the original post here; the global asLogin(dataReturn) replaces the
    // editor fields with internal widget markup only when `login` is true.
    post,
    posts,
    page,
    related,
    search,
    category,
    pagination,
    navigation,
    login,

    // Additional custom variables
    // categories,
  };

  return asLogin(dataReturn);
};
