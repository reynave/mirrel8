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

/**
 * Theme controller return helper for widget rows (`context.widgets(...)`): when
 * `login` is true, returns a copy of the array with every editable widget field
 * (`content`, `title`, `h1`..`h6`) replaced by internal editor widget markup
 * targeting the `widgets` CMS alias; otherwise returns the array unchanged.
 */
declare function asLoginWidgets<T extends Array<Record<string, any>>>(
  widgets: T,
  options?: { login?: boolean; table?: string },
): Promise<T>;
