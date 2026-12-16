const { body, param, query } = require('express-validator');

/**
 * Aturan validasi untuk endpoint /api/v1/posts.
 * Dipisah dari router agar `system/router/api/post.router.js` hanya berisi path dan
 * urutan middleware (lihat konvensi di doc/agent-server.md).
 */

/** Flag kolom 0/1: status. */
const flagRule = (field) => body(field)
  .optional()
  .isIn([0, 1, '0', '1']).withMessage(`${field} harus 0 atau 1`)
  .toInt();

/** Kolom varchar(250) yang dibersihkan dari HTML oleh controller. */
const textRule = (field) => body(field)
  .optional({ values: 'falsy' })
  .isString().withMessage(`${field} harus berupa teks`)
  .trim()
  .isLength({ max: 250 }).withMessage(`${field} maksimal 250 karakter`);

/** publishedDate menerima ISO 8601 ("2026-01-31T10:00:00Z") atau MySQL DATETIME. */
const publishedDateRule = body('publishedDate')
  .optional({ values: 'falsy' })
  .custom((value) => {
    const normalized = String(value).replace(' ', 'T');
    if (Number.isNaN(new Date(normalized).getTime())) {
      throw new Error('publishedDate harus tanggal yang valid');
    }
    return true;
  });

/** GET /api/v1/posts - filter daftar post + pagination. */
const listRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page minimal 1').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit antara 1-100').toInt(),
  query('status').optional().isIn(['0', '1', 'all']).withMessage("Status harus '0', '1', atau 'all'"),
  query('pagesId').optional().isInt({ min: 0 }).withMessage('pagesId harus angka >= 0').toInt(),
  query('usersGroupId').optional().isInt({ min: 0 }).withMessage('usersGroupId harus angka >= 0').toInt(),
  query('category').optional().trim().isLength({ max: 250 }).withMessage('category maksimal 250 karakter'),
  query('search').optional().trim().isLength({ max: 100 }).withMessage('Kata kunci maksimal 100 karakter'),
];

/** Param :id untuk endpoint detail, update, dan hapus. */
const idRule = [
  param('id').isInt({ min: 1 }).withMessage('ID post harus berupa angka').toInt(),
];

/** Field opsional yang dipakai bersama oleh create dan update. */
const optionalFieldRules = [
  body('slug')
    .optional({ values: 'falsy' })
    .trim()
    .matches(/^[a-zA-Z0-9\s\-_]+$/).withMessage('Slug hanya boleh berisi huruf, angka, spasi, garis hubung, dan garis bawah')
    .isLength({ max: 250 }).withMessage('Slug maksimal 250 karakter'),
  textRule('category'),
  body('usersGroupId').optional().isInt({ min: 0 }).withMessage('usersGroupId harus angka >= 0').toInt(),
  body('pagesId').optional().isInt({ min: 0 }).withMessage('pagesId harus angka >= 0').toInt(),
  body('sorting').optional().isInt({ min: 0, max: 32767 }).withMessage('sorting harus angka 0-32767').toInt(),
  flagRule('status'),
  publishedDateRule,
  body('h1').optional().isString().withMessage('h1 harus berupa teks'),
  body('h2').optional().isString().withMessage('h2 harus berupa teks'),
  body('h3').optional().isString().withMessage('h3 harus berupa teks'),
  body('h4').optional().isString().withMessage('h4 harus berupa teks'),
  body('h5').optional().isString().withMessage('h5 harus berupa teks'),
  body('h6').optional().isString().withMessage('h6 harus berupa teks'),
  body('img').optional().isString().withMessage('img harus berupa teks'),
  body('content').optional().isString().withMessage('content harus berupa teks'),
];

/** POST /api/v1/posts - title wajib, sisanya opsional. */
const createRules = [
  body('title')
    .trim()
    .notEmpty().withMessage('Judul post wajib diisi')
    .isLength({ max: 250 }).withMessage('Judul post maksimal 250 karakter'),
  ...optionalFieldRules,
];

/** PUT /api/v1/posts/:id - semua field opsional (partial update). */
const updateRules = [
  body('title')
    .optional()
    .trim()
    .notEmpty().withMessage('Judul post tidak boleh kosong')
    .isLength({ max: 250 }).withMessage('Judul post maksimal 250 karakter'),
  ...optionalFieldRules,
];

module.exports = {
  listRules,
  idRule,
  optionalFieldRules,
  createRules,
  updateRules,
};
