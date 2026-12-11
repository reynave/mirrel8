const { DB_NAME_PATTERN } = require('./database');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HOST_PATTERN = /^[A-Za-z0-9._:-]+$/;

function text(value) {
  return String(value === undefined || value === null ? '' : value).trim();
}

/**
 * Validasi form langkah 1 (koneksi database).
 *
 * @param {object} body - req.body
 * @returns {{ values: object, errors: Array<{field: string, message: string}> }}
 */
function validateDatabaseForm(body) {
  const values = {
    host: text(body.host) || '127.0.0.1',
    port: text(body.port) || '3306',
    user: text(body.user),
    password: body.password === undefined ? '' : String(body.password),
    database: text(body.database),
  };

  const errors = [];
  const portNumber = Number(values.port);

  if (!values.host) {
    errors.push({ field: 'host', message: 'Host database wajib diisi.' });
  } else if (!HOST_PATTERN.test(values.host)) {
    errors.push({ field: 'host', message: 'Host hanya boleh berisi huruf, angka, titik, garis bawah, titik dua, atau minus.' });
  }

  if (!values.port) {
    errors.push({ field: 'port', message: 'Port database wajib diisi.' });
  } else if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
    errors.push({ field: 'port', message: 'Port harus berupa angka 1 - 65535.' });
  }

  if (!values.user) {
    errors.push({ field: 'user', message: 'User database wajib diisi.' });
  }

  if (!values.database) {
    errors.push({ field: 'database', message: 'Nama database wajib diisi.' });
  } else if (!DB_NAME_PATTERN.test(values.database)) {
    errors.push({ field: 'database', message: 'Nama database hanya boleh huruf, angka, dan garis bawah (maksimal 64 karakter).' });
  }

  return { values, errors };
}

/**
 * Validasi form langkah 2 (akun administrator).
 *
 * @param {object} body - req.body
 * @returns {{ values: object, errors: Array<{field: string, message: string}> }}
 */
function validateAdminForm(body) {
  const values = {
    name: text(body.name),
    email: text(body.email).toLowerCase(),
    seedDemo: String(body.seedDemo) === '1' || body.seedDemo === 'on',
  };

  const password = body.password === undefined ? '' : String(body.password);
  const passwordConfirm = body.password_confirm === undefined ? '' : String(body.password_confirm);

  const errors = [];

  if (!values.name) {
    errors.push({ field: 'name', message: 'Nama administrator wajib diisi.' });
  } else if (values.name.length < 3 || values.name.length > 100) {
    errors.push({ field: 'name', message: 'Nama harus 3 - 100 karakter.' });
  }

  if (!values.email) {
    errors.push({ field: 'email', message: 'Email wajib diisi.' });
  } else if (!EMAIL_PATTERN.test(values.email) || values.email.length > 150) {
    errors.push({ field: 'email', message: 'Format email tidak valid.' });
  }

  if (!password) {
    errors.push({ field: 'password', message: 'Password wajib diisi.' });
  } else if (password.length < 8) {
    errors.push({ field: 'password', message: 'Password minimal 8 karakter.' });
  } else if (password.length > 72) {
    errors.push({ field: 'password', message: 'Password maksimal 72 karakter.' });
  }

  if (password !== passwordConfirm) {
    errors.push({ field: 'password_confirm', message: 'Konfirmasi password tidak sama.' });
  }

  return { values: { ...values, password }, errors };
}

module.exports = { validateDatabaseForm, validateAdminForm };
