const { body, param } = require('express-validator');

/**
 * Aturan validasi untuk endpoint REST API CMS global `/api/v1/cms`.
 * Daftar alias dan nama field harus sama dengan registry di
 * `system/model/cms.model.js` (validasi per tabel tetap di model/controller).
 */

const TABLE_ALIASES = ['post', 'posts', 'widget', 'widgets', 'label', 'labels'];

/** Kolom editor yang mungkin dikirim lewat body `field` (default `content`). */
const FIELD_NAMES = ['content', 'title', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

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

/**
 * Body PUT: `content` wajib ada dan berupa string (string kosong diperbolehkan);
 * `field` opsional (default `content`).
 */
const updateRules = [
  body('content')
    .custom((value) => value !== undefined && value !== null)
    .withMessage('content wajib dikirim')
    .bail()
    .isString()
    .withMessage('content harus berupa teks'),
  body('field')
    .optional()
    .isString()
    .withMessage('field harus berupa teks')
    .bail()
    .trim()
    .isIn(FIELD_NAMES)
    .withMessage(`field harus salah satu dari: ${FIELD_NAMES.join(', ')}`),
];

module.exports = {
  tableParamRules,
  idParamRules,
  recordParamRules,
  updateRules,
};
