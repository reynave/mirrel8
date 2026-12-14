/**
 * Error yang membawa status HTTP sehingga bisa langsung dipakai
 * oleh error middleware tanpa perlu mapping tambahan.
 */
class HttpError extends Error {
  /**
   * @param {number} statusCode - status HTTP (400, 401, 404, 422, ...)
   * @param {string} message - pesan yang aman ditampilkan ke client
   * @param {Array<object>|null} errors - detail error (opsional)
   */
  constructor(statusCode, message, errors = null) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;

    if (typeof Error.captureStackTrace === 'function') {
      Error.captureStackTrace(this, HttpError);
    }
  }
}

module.exports = HttpError;
