/**
 * Membungkus handler async agar setiap error/rejection otomatis
 * diteruskan ke error middleware Express.
 *
 * @param {Function} handler - (req, res, next) => Promise<any>
 * @returns {Function} handler Express yang aman dari unhandled rejection
 */
module.exports = function asyncHandler(handler) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};
