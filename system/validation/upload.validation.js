const { body } = require('express-validator');

/**
 * Validation rules for the editor clipboard upload
 * (`POST /api/v1/uploads/clipboard`, multipart field `image`).
 *
 * Extra multipart text fields (parsed by multer before this chain runs):
 * - `tableName` : required, `post`/`posts` or `widget`/`widgets` (aliases are
 *   normalized to `post` / `widget` by the controller)
 * - `tableField`: optional, default `content` (only `content` is accepted)
 * - `tableId`   : required, `post.id` or `widget.id` that owns the pasted content
 *
 * The `clipboard` row itself is written by
 * `system/controller/api/upload.controller.js` after the image is stored.
 */

const TABLE_NAMES = ['post', 'posts', 'widget', 'widgets'];
const TABLE_FIELDS = ['content'];

const clipboardRules = [
  body('tableName')
    .exists({ values: 'falsy' }).withMessage('tableName wajib dikirim')
    .bail()
    .trim()
    .toLowerCase()
    .isIn(TABLE_NAMES)
    .withMessage(`tableName harus salah satu dari: ${TABLE_NAMES.join(', ')}`),
  body('tableField')
    .optional({ values: 'falsy' })
    .trim()
    .isIn(TABLE_FIELDS)
    .withMessage(`tableField harus salah satu dari: ${TABLE_FIELDS.join(', ')}`),
  body('tableId')
    .exists({ values: 'falsy' }).withMessage('tableId wajib dikirim')
    .bail()
    .isInt({ min: 1 })
    .withMessage('tableId harus bilangan bulat minimal 1')
    .toInt(),
];

module.exports = { TABLE_NAMES, TABLE_FIELDS, clipboardRules };
