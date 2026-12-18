/**
 * Theme controller for themes/view/pages.ejs
 *
 * Used by `/<slug>` pages and by the landing page when it does not use the
 * `home` theme (also custom themes whose view file does not exist yet and fall
 * back to pages.ejs). `locals` holds the built-in system variables; this file
 * returns the variables used by the view and is the place to add custom
 * variables (manual queries) without touching the system/ folder.
 *
 * Parameters:
 * - locals  : built-in system variables -> title, page, theme, databaseError,
 *             navigation, posts, breadcrumb, children, pagination
 * - context : { req, res, params, query, db, label, post, widgets, models, helpers }
 *             - db.query(sql, params) -> array of rows (mysql2 pool.query)
 *             - label(name, fallback) -> label content from the `label` table
 *               (auto-inserts when missing; row(name) -> { id, name, content, href },
 *               all() -> { name: content })
 *             - post(key, options) -> one post (object) by URL slug; auto-inserts
 *               with the URL slug when missing; post.all(options) -> array of posts
 *             - widgets(category, options) -> array of active widgets for a category
 *               (auto-inserts a default widget when the category has no data yet)
 *             - getWidget(category, options) -> `widgets(category)` already passed
 *               through `asLoginWidgets` using `res.locals.login` (one call/one array)
 *             - models.label / page / post / user / widget -> ready-to-use queries
 *             - helpers.format / sanitize / slug / pagination / navigation / label / post / widgets
 *
 * Global variables from res.locals are still automatically available in EJS:
 * currentPath, year, appName, formatDate, truncate, plainText, pageHref,
 * postHref, sessionUser, login (true when a login session is active, false for
 * guests).
 *
 * Widget editor fields (`pagesWidgets` from `context.getWidget('pagesWidgets')`):
 * - login = false -> `pagesWidgets` is an array of original widget rows
 * - login = true  -> `pagesWidgets` is an array of the same widget rows with
 *   `title` and `h1`..`h6` as internal inline contenteditable widgets
 *   (`contenteditable.ejs`) and `content` as the full-toolbar Quill widget
 *   (`quill-editor.ejs`), the same concept as `asLogin(dataReturn)` for a post.
 *   Each editor target saves through `PUT /api/v1/cms/widgets/:id` body
 *   `{ field, content }` via `system/public/js/cms-editor.js`. The original
 *   widget rows are never mutated.
 *
 * The returned object is merged into locals (it may override built-in values).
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
    // `login` comes from res.locals (global); the context fallback keeps this
    // controller working when locals are built manually.
    login = Boolean(context && context.res && context.res.locals && context.res.locals.login),
  } = locals || {};

  // Example custom variable (manual query) - uncomment to use:
  // const rows = await context.db.query(
  //   'SELECT COUNT(*) AS total FROM `post` WHERE `pagesId` = ? AND `status` = 1',
  //   [page ? page.id : 0],
  // );
  // const totalPagePosts = Number(rows[0] ? rows[0].total : 0);
  // One call returns an array of widget objects for both cases:
  // - guest     -> original widget rows (raw field values)
  // - logged in -> rows with `title`, `h1`..`h6` as inline contenteditable
  //                widgets and `content` as the Quill widget
  const pagesWidgets = await context.getWidget('pagesWidgets');

  const dataReturn =  {
    // Built-in variables used by themes/view/pages.ejs
    title,
    page,
    theme,
    databaseError,
    navigation,
    posts,
    breadcrumb,
    children,
    pagination,
    login,

    // Additional custom variables
    // totalPagePosts,
    pagesWidgets,
  };
 
  return asLogin(dataReturn);
};
