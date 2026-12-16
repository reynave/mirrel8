/**
 * Global helpers registered in `server.js` and available in every theme
 * controller (no import needed).
 */

/**
 * Theme controller return helper: when `dataReturn.login` is true and
 * `dataReturn.post` exists, returns a copy with the `post` editor fields
 * replaced by internal widget markup; otherwise returns `dataReturn` unchanged.
 * `post.content` uses the full-toolbar Quill widget
 * (`system/view/admin/partials/quill-editor.ejs`); `post.title` and
 * `post.h1`..`post.h6` use the inline contenteditable widget
 * (`system/view/admin/partials/contenteditable.ejs`).
 */
declare function asLogin<T extends Record<string, any>>(dataReturn: T): Promise<T>;
