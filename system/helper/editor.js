const path = require('path');
const ejs = require('ejs');

/**
 * Global editor helper for theme controllers.
 *
 * The Quill widget lives in `system/view/admin/partials/quill-editor.ejs`
 * (internal system file, users must not edit it). Content returned to the
 * view/JSON depends on the login state:
 * - login = true  -> `post.content` is replaced by editor widget markup (original post is never mutated)
 * - login = false -> data is returned unchanged (original post.content)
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

/**
 * Render the Quill widget markup for one post.
 *
 * @param {object} post
 * @returns {Promise<string>} widget HTML (holder `[data-mirrel-editor]`)
 */
function renderEditorWidget(post) {
  return ejs.renderFile(EDITOR_PARTIAL, { post }, { views: [ADMIN_PARTIALS_DIR] });
}

/**
 * Theme controller return data for the view/JSON according to the login state.
 *
 * - `dataReturn.login = true` + `dataReturn.post` exists -> copy of the data with
 *   `post.content` replaced by Quill widget markup (original post is never mutated)
 * - `login = false` / no post -> original `dataReturn` unchanged
 * - partial render failure -> original `dataReturn` + warning (never throws)
 *
 * @param {object} dataReturn - locals object returned by the theme controller
 * @returns {Promise<object>} dataReturn (with widget post.content when logged in)
 */
async function asLogin(dataReturn) {
  if (!dataReturn || typeof dataReturn !== 'object') return dataReturn;

  const { login, post } = dataReturn;
  if (!login || !post) return dataReturn;

  try {
    return {
      ...dataReturn,
      post: { ...post, content: await renderEditorWidget(post) },
    };
  } catch (error) {
    console.warn(`[CMS] Failed to render quill-editor partial: ${error.message}`);
    return dataReturn;
  }
}

module.exports = {
  renderEditorWidget,
  asLogin,
};
