/**
 * Format response JSON yang konsisten untuk seluruh REST API.
 *
 * Sukses  : { success: true,  message, data, meta? }
 * Gagal   : { success: false, message, errors? }
 */

function success(res, data = null, message = 'OK', meta = null) {
  const body = { success: true, message, data };
  if (meta) body.meta = meta;
  return res.status(200).json(body);
}

function created(res, data = null, message = 'Data berhasil dibuat', meta = null) {
  const body = { success: true, message, data };
  if (meta) body.meta = meta;
  return res.status(201).json(body);
}

function fail(res, statusCode = 400, message = 'Permintaan tidak dapat diproses', errors = null) {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(statusCode).json(body);
}

module.exports = { success, created, fail };
