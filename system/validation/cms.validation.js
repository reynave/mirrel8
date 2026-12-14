const { body, param } = require('express-validator');

/**
 * Aturan validasi untuk endpoint REST API CMS global `/api/v1/cms`.
 * Daftar alias harus sama dengan registry di `system/model/cms.model.js`.
 */

const TABLE_ALIASES = ['post', 'posts', 'widget', 'widgets', 'label', 'labels'];

/** Param :table - nama tabel atau alias jamaknya. */
const tableParamRules = [
  param('table')
    .trim()
    .toLowerCase()
    .isIn(TABLE_ALIASES)
    .withMessage(`table harus salah satu dari: ${TABLE_ALIASES.join(', ')}`),
];

/** Param :id - primary key record CMS. */
const idParamRules = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('ID harus bilangan bulat minimal 1')
    .toInt(),
];

/** Gabungan validasi param untuk GET/PUT `/:table/:id`. */
const recordParamRules = [...tableParamRules, ...idParamRules];

/** Body PUT: `content` wajib ada dan berupa string (string kosong diperbolehkan). */
const updateRules = [
  body('content')
    .custom((value) => value !== undefined && value !== null)
    .withMessage('content wajib dikirim')
    .bail()
    .isString()
    .withMessage('content harus berupa teks'),
];

module.exports = {
  tableParamRules,
  idParamRules,
  recordParamRules,
  updateRules,
};
