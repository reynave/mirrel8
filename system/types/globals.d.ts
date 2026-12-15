/**
 * Global helpers registered in `server.js` and available in every theme
 * controller (no import needed).
 */

/**
 * Theme controller return helper: when `dataReturn.login` is true and
 * `dataReturn.post` exists, returns a copy with `post.content` replaced by the
 * Quill editor widget markup; otherwise returns `dataReturn` unchanged.
 */
declare function asLogin<T extends Record<string, any>>(dataReturn: T): Promise<T>;
