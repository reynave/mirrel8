const fs = require('fs/promises');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

const DEMO = require('./demo-content');

const SCHEMA_PATH = path.join(__dirname, '..', '..', 'system', 'database', 'schema.sql');
const DB_NAME_PATTERN = /^[A-Za-z0-9_]{1,64}$/;

const DEMO_EDITOR = { name: 'Editor MIRREL', email: 'editor@mirrel9.local', password: 'Editor#12345' };

function buildConfig(cfg, withDatabase) {
  if (!DB_NAME_PATTERN.test(String(cfg.database || ''))) {
    throw new Error('Nama database hanya boleh huruf, angka, dan garis bawah.');
  }

  const config = {
    host: cfg.host,
    port: Number(cfg.port),
    user: cfg.user,
    password: cfg.password || '',
    charset: 'utf8mb4_general_ci',
    connectTimeout: 8000,
  };

  if (withDatabase) {
    config.database = cfg.database;
  }

  return config;
}

async function withConnection(cfg, withDatabase, handler) {
  const connection = await mysql.createConnection(buildConfig(cfg, withDatabase));

  try {
    return await handler(connection);
  } finally {
    await connection.end().catch(() => {});
  }
}

/**
 * Pesan error MySQL yang ramah untuk ditampilkan di wizard.
 */
function describeError(error) {
  switch (error && error.code) {
    case 'ECONNREFUSED':
      return 'Koneksi ditolak. Pastikan layanan MySQL/MariaDB sudah berjalan dan host/port benar.';
    case 'ENOTFOUND':
      return 'Host database tidak ditemukan. Periksa kembali nilai host.';
    case 'ETIMEDOUT':
      return 'Koneksi ke server database melebihi batas waktu (timeout).';
    case 'ER_ACCESS_DENIED_ERROR':
      return 'User atau password database salah, atau user tidak diizinkan login dari host ini.';
    case 'ER_DBACCESS_DENIED_ERROR':
      return 'User database tidak memiliki hak akses ke database tersebut.';
    case 'ER_BAD_DB_ERROR':
      return 'Database tidak ditemukan.';
    case 'ER_NOT_SUPPORTED_AUTH_MODE':
      return 'Mode autentikasi user MySQL 8 (caching_sha2_password) belum didukung driver.';
    case 'PROTOCOL_CONNECTION_LOST':
    case 'ECONNRESET':
      return 'Koneksi database terputus saat proses instalasi.';
    default:
      return (error && (error.sqlMessage || error.message)) || 'Terjadi kesalahan tidak diketahui.';
  }
}

/**
 * Uji koneksi ke server MySQL (tanpa memilih database) sekaligus
 * mendeteksi apakah database tujuan sudah ada.
 */
async function testConnection(cfg) {
  return withConnection(cfg, false, async (connection) => {
    const [versionRows] = await connection.query('SELECT VERSION() AS version');
    const [databaseRows] = await connection.query(
      'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?',
      [cfg.database],
    );

    return {
      version: versionRows[0].version,
      databaseExists: databaseRows.length > 0,
    };
  });
}

async function ensureDatabase(cfg) {
  return withConnection(cfg, false, async (connection) => {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`,
    );
  });
}

/**
 * Membaca database/schema.sql lalu mengubahnya menjadi daftar statement
 * yang bisa dieksekusi satu per satu pada database pilihan user.
 */
async function loadSchemaStatements() {
  const sql = await fs.readFile(SCHEMA_PATH, 'utf8');

  const withoutComments = sql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  const withoutDatabaseStatements = withoutComments
    .replace(/CREATE\s+DATABASE[\s\S]*?;/gi, '')
    .replace(/^\s*USE\s+`?[A-Za-z0-9_]+`?\s*;/gim, '');

  return withoutDatabaseStatements
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

async function runSchema(cfg) {
  const statements = await loadSchemaStatements();

  return withConnection(cfg, true, async (connection) => {
    for (const statement of statements) {
      await connection.query(statement);
    }

    return statements.length;
  });
}

/**
 * Melihat kondisi database setelah skema dijalankan.
 * Arsitektur: `pages` = navigator, `post` = konten di dalam halaman.
 */
async function inspectInstall(cfg) {
  return withConnection(cfg, true, async (connection) => {
    const [users] = await connection.query('SELECT COUNT(*) AS total FROM users');
    const [pages] = await connection.query('SELECT COUNT(*) AS total FROM pages');
    const [posts] = await connection.query('SELECT COUNT(*) AS total FROM post');

    return {
      users: Number(users[0].total),
      pages: Number(pages[0].total),
      posts: Number(posts[0].total),
    };
  });
}

/**
 * Map `pages.url` dan `pages.slug` -> `pages.id` supaya post demo bisa menempel
 * ke halaman yang benar, termasuk ketika halaman sudah ada dari instalasi
 * sebelumnya.
 */
async function mapPageIdsByUrl(connection) {
  const [rows] = await connection.query('SELECT id, slug, url FROM pages');
  const map = new Map();

  rows.forEach((row) => {
    map.set(row.url, row.id);
    if (row.slug) map.set(row.slug, row.id);
  });

  return map;
}

async function seedDemoPages(connection, authorId) {
  for (const page of DEMO.pages) {
    await connection.query(
      `INSERT INTO pages
         (pagesId, \`landingPage\`, status, \`post\`, name, slug, url, themes,
          metadataDescription, metadataKeywords, metadataImage, sorting, href,
          hrefTargetBlank, presence, inputBy, updateBy)
       VALUES (0, ?, 1, 0, ?, ?, ?, 'default', ?, '', '', ?, '', 0, 1, ?, ?)`,
      [
        page.landingPage,
        page.name,
        page.slug || page.url,
        page.url,
        page.metadataDescription,
        page.sorting,
        authorId,
        authorId,
      ],
    );
  }

  return DEMO.pages.length;
}

async function seedDemoPosts(connection, authorId) {
  const pageIds = await mapPageIdsByUrl(connection);

  for (const post of DEMO.posts) {
    const publishedDate = new Date(Date.now() - post.publishedHoursAgo * 60 * 60 * 1000);

    await connection.query(
      `INSERT INTO post
         (\`usersGroupId\`, \`pagesId\`, category, slug, title,
          h1, h2, h3, h4, h5, img, \`publishedDate\`, content, sorting, status, inputBy, updateBy)
       VALUES (0, ?, ?, ?, ?, ?, '', '', '', '', '', ?, ?, ?, 1, ?, ?)`,
      [
        pageIds.get(post.page) || 0,
        post.category,
        post.slug,
        post.title,
        post.title,
        publishedDate,
        post.content,
        post.sorting,
        authorId,
        authorId,
      ],
    );
  }

  return DEMO.posts.length;
}

/**
 * Membuat/memperbarui akun admin, lalu opsional menambah data demo.
 */
async function installAdmin(cfg, admin, options = {}) {
  const passwordHash = await bcrypt.hash(admin.password, 10);

  return withConnection(cfg, true, async (connection) => {
    await connection.query(
      `INSERT INTO users (name, email, password, role)
       VALUES (?, ?, ?, 'admin')
       ON DUPLICATE KEY UPDATE name = VALUES(name), password = VALUES(password), role = 'admin'`,
      [admin.name, admin.email, passwordHash],
    );

    const [adminRows] = await connection.query('SELECT id FROM users WHERE email = ? LIMIT 1', [admin.email]);
    const adminId = adminRows[0].id;

    const result = { adminId, editorCreated: false, pagesCreated: 0, postsCreated: 0 };

    if (!options.seedDemo) {
      return result;
    }

    const [editorRows] = await connection.query('SELECT id FROM users WHERE email = ? LIMIT 1', [DEMO_EDITOR.email]);

    if (!editorRows.length) {
      const editorHash = await bcrypt.hash(DEMO_EDITOR.password, 10);
      await connection.query(
        "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'editor')",
        [DEMO_EDITOR.name, DEMO_EDITOR.email, editorHash],
      );
      result.editorCreated = true;
    }

    const [pageRows] = await connection.query('SELECT COUNT(*) AS total FROM pages');
    const [postRows] = await connection.query('SELECT COUNT(*) AS total FROM post');

    if (Number(pageRows[0].total) === 0) {
      result.pagesCreated = await seedDemoPages(connection, adminId);
    }

    if (Number(postRows[0].total) === 0) {
      result.postsCreated = await seedDemoPosts(connection, adminId);
    }

    return result;
  });
}

module.exports = {
  DB_NAME_PATTERN,
  DEMO_EDITOR,
  describeError,
  testConnection,
  ensureDatabase,
  loadSchemaStatements,
  runSchema,
  inspectInstall,
  installAdmin,
};
