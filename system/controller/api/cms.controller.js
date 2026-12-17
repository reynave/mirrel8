const asyncHandler = require('../../helper/asyncHandler');
const HttpError = require('../../helper/httpError');
const cmsModel = require('../../model/cms.model');
const { cleanHtml } = require('../../helper/sanitize');
const { success } = require('../../helper/response');

const SUPPORTED_HINT = 'posts, widgets, labels';

/**
 * Ambil konfigurasi tabel dari parameter URL atau lempar 422.
 *
 * @param {*} value
 * @returns {{ key: string, table: string, label: string, aliases: string[],
 *   fields: string[], touchUpdate: boolean }}
 */
function requireTable(value) {
  const config = cmsModel.resolveTable(value);
  if (!config) {
    throw new HttpError(422, `Tabel CMS '${value}' tidak didukung. Gunakan: ${SUPPORTED_HINT}`);
  }
  return config;
}

/**
 * Pastikan record ada.
 *
 * @param {{ key: string, label: string }} config
 * @param {number} id
 * @returns {Promise<object>}
 */
async function requireRecord(config, id) {
  const record = await cmsModel.findById(config.key, id);
  if (!record) throw new HttpError(404, `${config.label} tidak ditemukan`);
  return record;
}

/**
 * GET /api/v1/cms (role admin/editor)
 * Info tabel yang didukung editor CMS beserta alias dan kolom editornya
 * (`fields`).
 */
function tables(req, res) {
  return success(res, cmsModel.supportedTables(), 'Daftar tabel CMS yang didukung editor');
}

/**
 * GET /api/v1/cms/:table/:id (role admin/editor)
 * Ambil satu record CMS (mis. table=posts untuk tabel `post`).
 */
const detail = asyncHandler(async (req, res) => {
  const config = requireTable(req.params.table);
  const record = await requireRecord(config, req.params.id);

  return success(res, record, `${config.label} ditemukan`);
});

/**
 * PUT /api/v1/cms/:table/:id (role admin/editor)
 * Body: { content: "<p>HTML...</p>", field?: "content"|"title"|"h1".."h6" }
 *
 * `field` default `content`. Hanya kolom editor yang terdaftar di
 * `cms.model` (`config.fields`) yang boleh diubah; mis. tabel `post` dan
 * `widget` menerima `content`, `title`, `h1`..`h6`, sedangkan `label` hanya
 * `content`.
 * HTML dibersihkan `cleanHtml()` sebelum disimpan, sama seperti
 * `PUT /api/v1/posts/:id`.
 */
const updateContent = asyncHandler(async (req, res) => {
  const config = requireTable(req.params.table);
  await requireRecord(config, req.params.id);

  const rawField = req.body.field == null || req.body.field === '' ? 'content' : req.body.field;
  const field = cmsModel.resolveField(config.key, rawField);
  if (!field) {
    throw new HttpError(
      422,
      `Field CMS '${rawField}' tidak didukung untuk tabel ${config.table}. Gunakan: ${config.fields.join(', ')}`,
    );
  }

  const content = cleanHtml(req.body.content);
  const record = await cmsModel.updateField(
    config.key,
    req.params.id,
    field,
    content,
    req.user ? req.user.id : 0,
  );

  return success(res, record, `${config.label} berhasil diperbarui`);
});

module.exports = { tables, detail, updateContent };

