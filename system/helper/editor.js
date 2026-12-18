const path = require('path');
const ejs = require('ejs');

/**
 * Global editor helper for theme controllers.
 *
 * Every editable field of a post or widget row is rendered by an internal
 * widget partial owned by the system:
 * - `content` -> full-toolbar Quill widget (`system/view/admin/partials/quill-editor.ejs`)
 * - `title` and `h1` .. `h6` -> inline contenteditable widget
 *   (`system/view/admin/partials/contenteditable.ejs`), saved with Ctrl+S through
 *   `system/public/js/cms-editor.js` (same CMS endpoint).
 *
 * Content returned to the view/JSON depends on the login state:
 * - login = true  -> `content` and `title`/`h1`..`h6` are replaced by widget
 *                    markup (the original record is never mutated); each editor
 *                    target carries `mirrel-data-json="{ id, table, field }"`
 * - login = false -> data is returned unchanged (original field values)
 *
 * Helpers:
 * - `asLogin(dataReturn)` -> processes `dataReturn.post` (table `posts`)
 * - `asLoginWidgets(widgets, { login, table })` -> processes an array of widget
 *   rows (table `widgets` by default)
 *
 * Used by `themes/controller/posts.controller.js`:
 *   const dataReturn = { post, login, ... };
 *   return asLogin(dataReturn);
 * Used by `themes/controller/pages.controller.js` (one call via `context.getWidget`,
 * which fetches the rows and applies `asLoginWidgets` using `res.locals.login`):
 *   const pagesWidgets = await context.getWidget('pagesWidgets');
 * `asLoginWidgets` is also still available directly:
 *   const pagesWidgets = await asLoginWidgets(await context.widgets('pagesWidgets'), { login });
 * `asLogin` and `asLoginWidgets` are registered as global functions in
 * `server.js` and are also available through `context.asLogin` /
 * `context.asLoginWidgets` / `context.helpers.editor`.
 */

/** Internal admin partials folder owned by the system (outside editable `themes/view`). */
const ADMIN_PARTIALS_DIR = path.join(__dirname, '..', 'view', 'admin', 'partials');

/** Quill editor markup partial (holder `[data-mirrel-editor]`). */
const EDITOR_PARTIAL = path.join(ADMIN_PARTIALS_DIR, 'quill-editor.ejs');

/** Inline contenteditable markup partial (holder `[data-mirrel-contenteditable]`). */
const CONTENTEDITABLE_PARTIAL = path.join(ADMIN_PARTIALS_DIR, 'contenteditable.ejs');

/** `post` column edited with the full Quill toolbar (`quill-editor.ejs`). */
const FULL_FIELD = 'content';

/** `post` columns edited as inline contenteditable widgets (`contenteditable.ejs`). */
const CONTENTEDITABLE_FIELDS = ['title', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

/** Every `post`/`widget` column replaced by an editor widget when `login` is true. */
const EDITOR_FIELDS = [FULL_FIELD, ...CONTENTEDITABLE_FIELDS];

/** CMS table alias used by `asLogin(dataReturn)` for `post` rows. */
const POST_TABLE = 'posts';

/** CMS table alias used by `asLoginWidgets` for `widget` rows. */
const WIDGET_TABLE = 'widgets';

/** Only simple identifiers are accepted as CMS table names (matches cms.model.js). */
const SAFE_TABLE = /^[a-z0-9_]+$/i;

/**
 * Normalize one CMS table alias (`posts` / `widgets`).
 *
 * @param {*} value
 * @param {string} fallback
 * @returns {string}
 */
function normalizeTable(value, fallback) {
  const table = String(value == null ? '' : value).trim().toLowerCase();
  return SAFE_TABLE.test(table) ? table : fallback;
}

/**
 * Render the Quill widget markup for one record field (full toolbar).
 *
 * @param {object} post - `post` or `widget` row (`id` is used for `mirrel-data-json`)
 * @param {{ field?: string, table?: string }} [options] - `field` = column to edit
 *   (default `'content'`); `table` = CMS table alias written to `mirrel-data-json`
 *   (default `'posts'`, widgets use `'widgets'`)
 * @returns {Promise<string>} widget HTML (holder `[data-mirrel-editor]`)
 */
function renderEditorWidget(post, options = {}) {
  const field = String((options && options.field) || FULL_FIELD).trim() || FULL_FIELD;
  const table = normalizeTable(options && options.table, POST_TABLE);
  const value = post && post[field] != null ? String(post[field]) : '';

  return ejs.renderFile(
    EDITOR_PARTIAL,
    { post, field, value, table },
    { views: [ADMIN_PARTIALS_DIR] },
  );
}

/**
 * Render the inline contenteditable widget markup for one record field.
 *
 * @param {object} post - `post` or `widget` row (`id` is used for `mirrel-data-json`)
 * @param {{ field?: string, table?: string }} [options] - `field` = column to edit
 *   (default `'title'`); `table` = CMS table alias written to `mirrel-data-json`
 *   (default `'posts'`, widgets use `'widgets'`)
 * @returns {Promise<string>} widget HTML (holder `[data-mirrel-contenteditable]`)
 */
function renderContentEditableWidget(post, options = {}) {
  const field = String((options && options.field) || 'title').trim() || 'title';
  const table = normalizeTable(options && options.table, POST_TABLE);
  const value = post && post[field] != null ? String(post[field]) : '';

  return ejs.renderFile(
    CONTENTEDITABLE_PARTIAL,
    { post, field, value, table },
    { views: [ADMIN_PARTIALS_DIR] },
  );
}

/**
 * Theme controller return data for the view/JSON according to the login state.
 *
 * - `dataReturn.login = true` + `dataReturn.post` exists -> copy of the data with
 *   every editable post field replaced by its widget markup (`post.content` ->
 *   Quill, `post.title`/`post.h1`..`post.h6` -> contenteditable; the original post
 *   is never mutated).
 * - `login = false` / no post -> original `dataReturn` unchanged
 * - partial render failure -> original `dataReturn` + warning (never throws)
 *
 * @param {object} dataReturn - locals object returned by the theme controller
 * @returns {Promise<object>} dataReturn (with editor widget fields when logged in)
 */
async function asLogin(dataReturn) {
  if (!dataReturn || typeof dataReturn !== 'object') return dataReturn;

  const { login, post } = dataReturn;
  if (!login || !post) return dataReturn;

  let currentField = EDITOR_FIELDS[0];
  let currentPartial = EDITOR_PARTIAL;

  try {
    const nextPost = { ...post };
    for (const field of EDITOR_FIELDS) {
      currentField = field;
      const isContentEditable = CONTENTEDITABLE_FIELDS.includes(field);
      currentPartial = isContentEditable ? CONTENTEDITABLE_PARTIAL : EDITOR_PARTIAL;
      nextPost[field] = isContentEditable
        ? await renderContentEditableWidget(post, { field, table: POST_TABLE })
        : await renderEditorWidget(post, { field, table: POST_TABLE });
    }
    return { ...dataReturn, post: nextPost };
  } catch (error) {
    const partialName = path.basename(currentPartial);
    console.warn(`[CMS] Failed to render ${partialName} partial for field '${currentField}': ${error.message}`);
    return dataReturn;
  }
}

/**
 * Theme controller helper for widget rows (`context.widgets(...)`): when
 * `login` is true, every editable widget field is replaced by its internal
 * editor widget markup so the view can print `<%- item[field] %>`:
 * - `content` -> full-toolbar Quill widget (`quill-editor.ejs`)
 * - `title` and `h1`..`h6` -> inline contenteditable widget (`contenteditable.ejs`)
 *
 * Each row's editor metadata targets the `widgets` CMS alias
 * (`mirrel-data-json="{ id, table: 'widgets', field }"`), so saving goes through
 * `PUT /api/v1/cms/widgets/:id` body `{ field, content }` and Ctrl+S / Save work
 * exactly like post editor fields.
 *
 * - `login` false / empty array -> original array unchanged (original values)
 * - partial render failure -> original array + warning (never throws)
 * - original rows are never mutated
 *
 * @param {Array<object>} widgets - widget rows from `context.widgets(...)`
 * @param {{ login?: boolean, table?: string }} [options] - `login` from view locals;
 *   `table` = CMS table alias (default `'widgets'`)
 * @returns {Promise<Array<object>>} rows with editor widget fields when logged in
 */
async function asLoginWidgets(widgets, options = {}) {
  if (!Array.isArray(widgets) || !widgets.length) return widgets;

  const opts = options && typeof options === 'object' ? options : {};
  if (!opts.login) return widgets;

  const table = normalizeTable(opts.table, WIDGET_TABLE);
  let currentField = EDITOR_FIELDS[0];
  let currentPartial = EDITOR_PARTIAL;

  try {
    const nextWidgets = [];
    for (const row of widgets) {
      if (!row || typeof row !== 'object') {
        nextWidgets.push(row);
        continue;
      }

      const nextRow = { ...row };
      for (const field of EDITOR_FIELDS) {
        currentField = field;
        const isContentEditable = CONTENTEDITABLE_FIELDS.includes(field);
        currentPartial = isContentEditable ? CONTENTEDITABLE_PARTIAL : EDITOR_PARTIAL;
        nextRow[field] = isContentEditable
          ? await renderContentEditableWidget(row, { field, table })
          : await renderEditorWidget(row, { field, table });
      }
      nextWidgets.push(nextRow);
    }
    return nextWidgets;
  } catch (error) {
    const partialName = path.basename(currentPartial);
    console.warn(`[CMS] Failed to render ${partialName} partial for widget field '${currentField}': ${error.message}`);
    return widgets;
  }
}

module.exports = {
  EDITOR_FIELDS,
  CONTENTEDITABLE_FIELDS,
  POST_TABLE,
  WIDGET_TABLE,
  renderEditorWidget,
  renderContentEditableWidget,
  asLogin,
  asLoginWidgets,
};
