const path = require('path');
const ejs = require('ejs');

/**
 * Global editor helper for theme controllers.
 *
 * Every editable field of a post is rendered by an internal widget partial
 * owned by the system:
 * - `post.content` -> full-toolbar Quill widget (`system/view/admin/partials/quill-editor.ejs`)
 * - `post.title` and `post.h1` .. `post.h6` -> inline contenteditable widget
 *   (`system/view/admin/partials/contenteditable.ejs`), saved with Ctrl+S through
 *   `public/admin/js/posts-editor.js` (same CMS endpoint).
 *
 * Content returned to the view/JSON depends on the login state:
 * - login = true  -> `post.content` and `post.title`/`post.h1`..`post.h6` are
 *                    replaced by widget markup (the original post is never mutated)
 * - login = false -> data is returned unchanged (original field values)
 *
 * Used by `themes/controller/posts.controller.js`:
 *   const dataReturn = { post, login, ... };
 *   return asLogin(dataReturn);
 * `asLogin` is registered as a global function in `server.js` and is also
 * available through `context.asLogin` / `context.helpers.editor.asLogin`.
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

/** Every `post` column replaced by an editor widget when `login` is true. */
const EDITOR_FIELDS = [FULL_FIELD, ...CONTENTEDITABLE_FIELDS];

/**
 * Render the Quill widget markup for one post field (full toolbar).
 *
 * @param {object} post
 * @param {{ field?: string }} [options] - `field` = `post` column to edit; default `'content'`
 * @returns {Promise<string>} widget HTML (holder `[data-mirrel-editor]`)
 */
function renderEditorWidget(post, options = {}) {
  const field = String((options && options.field) || FULL_FIELD).trim() || FULL_FIELD;
  const value = post && post[field] != null ? String(post[field]) : '';

  return ejs.renderFile(
    EDITOR_PARTIAL,
    { post, field, value },
    { views: [ADMIN_PARTIALS_DIR] },
  );
}

/**
 * Render the inline contenteditable widget markup for one post field.
 *
 * @param {object} post
 * @param {{ field?: string }} [options] - `field` = `post` column to edit; default `'title'`
 * @returns {Promise<string>} widget HTML (holder `[data-mirrel-contenteditable]`)
 */
function renderContentEditableWidget(post, options = {}) {
  const field = String((options && options.field) || 'title').trim() || 'title';
  const value = post && post[field] != null ? String(post[field]) : '';

  return ejs.renderFile(
    CONTENTEDITABLE_PARTIAL,
    { post, field, value },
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
        ? await renderContentEditableWidget(post, { field })
        : await renderEditorWidget(post, { field });
    }
    return { ...dataReturn, post: nextPost };
  } catch (error) {
    const partialName = path.basename(currentPartial);
    console.warn(`[CMS] Failed to render ${partialName} partial for field '${currentField}': ${error.message}`);
    return dataReturn;
  }
}

module.exports = {
  EDITOR_FIELDS,
  CONTENTEDITABLE_FIELDS,
  renderEditorWidget,
  renderContentEditableWidget,
  asLogin,
};
