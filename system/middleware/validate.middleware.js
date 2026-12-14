const { validationResult } = require('express-validator');
const HttpError = require('../helper/httpError');

/**
 * Dipasang setelah chain express-validator.
 * Mengubah hasil validasi menjadi error 422 yang seragam.
 */
module.exports = function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }).map((error) => ({
    field: error.path,
    location: error.location,
    message: error.msg,
  }));

  return next(new HttpError(422, 'Data yang dikirim tidak valid', errors));
};
