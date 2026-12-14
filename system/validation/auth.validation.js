const { body } = require('express-validator');

/**
 * Aturan validasi form login website (POST /login).
 *
 * Berbeda dengan validation/page.validation.js yang dipakai endpoint JSON,
 * hasil aturan ini tidak diubah oleh middleware/validate.middleware.js menjadi
 * response 422 JSON. Controller web membaca `validationResult(req)` sendiri
 * supaya form bisa dirender ulang beserta pesan error per field.
 */

const loginRules = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email wajib diisi')
    .isLength({ max: 150 }).withMessage('Email maksimal 150 karakter')
    .isEmail().withMessage('Format email tidak valid')
    .toLowerCase(),
  body('password')
    .notEmpty().withMessage('Password wajib diisi')
    .isLength({ max: 100 }).withMessage('Password maksimal 100 karakter'),
];

module.exports = { loginRules };
