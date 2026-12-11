const HttpError = require('../helper/httpError');
const { fail } = require('../helper/response');
const { wantsJsonData } = require('../helper/request');

const DB_UNAVAILABLE_CODES = ['ECONNREFUSED', 'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR'];

function wantsJson(req) {
  // `/api/*`, request XHR, atau halaman web dengan `?data=json` (lihat page.controller).
  return req.path.startsWith('/api') || req.xhr === true || wantsJsonData(req);
}

/**
 * Handler ketika tidak ada route yang cocok.
 */
function notFoundHandler(req, res) {
  if (wantsJson(req)) {
    return fail(res, 404, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`);
  }

  return res.status(404).render('error/404', {
    title: 'Halaman tidak ditemukan',
    url: req.originalUrl,
  });
}

/**
 * Error handler terpusat.
 * - DB error dipetakan ke 503 / 409.
 * - Error internal tidak membocorkan stack di production.
 */
function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Terjadi kesalahan pada server';
  let errors = error.errors || null;

  if (error.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'Data yang dikirim sudah terdaftar (duplikat)';
  } else if (DB_UNAVAILABLE_CODES.includes(error.code)) {
    statusCode = 503;
    message = 'Koneksi database gagal. Pastikan MySQL berjalan dan jalankan "npm run db:setup".';
  } else if (error.name === 'SyntaxError' && 'body' in error) {
    statusCode = 400;
    message = 'Body request bukan JSON yang valid';
  }

  if (statusCode >= 500) {
    console.error('[ERROR]', req.method, req.originalUrl);
    console.error(error);
  }

  if (res.headersSent) return next(error);

  if (wantsJson(req)) {
    return fail(res, statusCode, message, errors);
  }

  const view = statusCode === 404 ? 'error/404' : 'error/500';

  return res.status(statusCode).render(view, {
    title: statusCode === 404 ? 'Halaman tidak ditemukan' : 'Terjadi kesalahan',
    url: req.originalUrl,
    statusCode,
    message,
    stack: process.env.NODE_ENV === 'production' ? null : error.stack,
  });
}

module.exports = { notFoundHandler, errorHandler };
