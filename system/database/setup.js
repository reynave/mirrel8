require('dotenv').config();

const fs = require('fs/promises');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const DB_NAME = process.env.DB_NAME || 'cms_mirrel9';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@mirrel9.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin#12345';

/**
 * Nama database dipakai di dalam backtick, jadi batasi karakternya.
 */
function assertSafeDatabaseName(name) {
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error(`Nama database tidak valid: ${name}`);
  }
}

async function runSchema(connection) {
  const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');

  // schema.sql tetap bisa diimpor manual (berisi CREATE DATABASE + USE), jadi
  // kedua statement itu dibuang dulu supaya `DB_NAME` dari .env yang dipakai.
  const scopedSql = schemaSql
    .replace(/CREATE\s+DATABASE[\s\S]*?;/gi, '')
    .replace(/^\s*USE\s+`?[A-Za-z0-9_]+`?\s*;/gim, '');

  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`,
  );
  await connection.query(`USE \`${DB_NAME}\``);
  await connection.query(scopedSql);

  console.log(`[SETUP] Skema database "${DB_NAME}" siap`);
}

async function seedUsers(connection) {
  const [rows] = await connection.query(`SELECT COUNT(*) AS total FROM \`${DB_NAME}\`.users`);
  if (Number(rows[0].total) > 0) {
    console.log('[SETUP] Tabel users sudah berisi data, seeding user dilewati');
    return null;
  }

  const adminPasswordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const editorPasswordHash = await bcrypt.hash('Editor#12345', 10);

  await connection.query(
    `INSERT INTO \`${DB_NAME}\`.users (name, email, password, role) VALUES (?, ?, ?, ?), (?, ?, ?, ?)`,
    [
      'Administrator MIRREL', ADMIN_EMAIL, adminPasswordHash, 'admin',
      'Editor MIRREL', 'editor@mirrel9.local', editorPasswordHash, 'editor',
    ],
  );

  console.log('[SETUP] 2 user demo dibuat (admin & editor)');
  return true;
}

/**
 * Mengambil id user admin sebagai pemilik data demo (kolom inputBy/updateBy).
 */
async function getAdminId(connection) {
  const [rows] = await connection.query(
    `SELECT id FROM \`${DB_NAME}\`.users ORDER BY (role = 'admin') DESC, id ASC LIMIT 1`,
  );
  return rows[0] ? rows[0].id : null;
}

/**
 * Halaman demo = navigator website.
 *
 * @returns {Promise<Map<string, number>>} map `url` -> `id` halaman
 */
async function seedPages(connection, authorId) {
  const pageIds = new Map();
  const [existing] = await connection.query(`SELECT \`id\`, \`slug\`, \`url\` FROM \`${DB_NAME}\`.pages`);
  existing.forEach((row) => {
    pageIds.set(row.url, row.id);
    if (row.slug) pageIds.set(row.slug, row.id);
  });

  if (existing.length > 0) {
    console.log('[SETUP] Tabel pages sudah berisi data, seeding halaman dilewati');
    return pageIds;
  }

  const pages = [
    { name: 'Beranda', slug: 'beranda', url: 'beranda', landingPage: 1, sorting: 1, description: 'Halaman utama CMS MIRREL 9' },
    { name: 'Berita', slug: 'berita', url: 'berita', landingPage: 0, sorting: 2, description: 'Kumpulan tulisan yang sudah dipublikasikan' },
    { name: 'Tentang Kami', slug: 'tentang-kami', url: 'tentang-kami', landingPage: 0, sorting: 3, description: 'Profil singkat CMS MIRREL 9' },
  ];

  for (const page of pages) {
    const [result] = await connection.query(
      `INSERT INTO \`${DB_NAME}\`.pages
         (\`pagesId\`, \`landingPage\`, \`status\`, \`post\`, \`name\`, \`slug\`, \`url\`, \`themes\`,
          \`metadataDescription\`, \`metadataKeywords\`, \`metadataImage\`, \`sorting\`, \`href\`,
          \`hrefTargetBlank\`, \`presence\`, \`inputBy\`, \`updateBy\`)
       VALUES (0, ?, 1, 0, ?, ?, ?, 'default', ?, '', '', ?, '', 0, 1, ?, ?)`,
      [page.landingPage, page.name, page.slug, page.url, page.description, page.sorting, authorId, authorId],
    );

    pageIds.set(page.url, result.insertId);
    pageIds.set(page.slug, result.insertId);
  }

  console.log(`[SETUP] ${pages.length} halaman demo dibuat`);
  return pageIds;
}

/**
 * Post demo yang menempel pada halaman (`pagesId`).
 *
 * @param {Map<string, number>} pageIds
 */
async function seedPosts(connection, authorId, pageIds) {
  const [rows] = await connection.query(`SELECT COUNT(*) AS total FROM \`${DB_NAME}\`.post`);
  if (Number(rows[0].total) > 0) {
    console.log('[SETUP] Tabel post sudah berisi data, seeding post dilewati');
    return;
  }

  const posts = [
    {
      page: 'beranda',
      title: 'Selamat Datang di CMS MIRREL 9',
      slug: 'selamat-datang-di-cms-mirrel-9',
      category: 'pengumuman',
      sorting: 1,
      hoursAgo: 72,
      content: `
        <p>CMS MIRREL 9 adalah starter website yang menggabungkan <strong>REST API</strong> dan
        halaman server-side rendering dengan EJS. Tabel <code>pages</code> dipakai sebagai
        navigator/struktur menu, sedangkan isi setiap halaman disimpan di tabel <code>post</code>.</p>
        <ul>
          <li><code>system/</code> - kode inti (router, controller, model, helper) yang tidak perlu diubah</li>
          <li><code>themes/view</code> - template EJS untuk tampilan website</li>
          <li><code>themes/controller</code> - controller tema untuk variable custom tiap view</li>
        </ul>
        <p>Relasi konten: satu baris <code>pages</code> memiliki banyak baris <code>post</code>
        melalui <code>pages.id = post.pagesId</code>.</p>
      `,
    },
    {
      page: 'berita',
      title: 'Panduan Cepat REST API dengan JWT',
      slug: 'panduan-cepat-rest-api-dengan-jwt',
      category: 'panduan',
      sorting: 1,
      hoursAgo: 24,
      content: `
        <p>Semua endpoint yang mengubah data wajib menyertakan header berikut:</p>
        <pre><code>Authorization: Bearer &lt;token&gt;</code></pre>
        <p>Langkah paling cepat untuk mencoba API:</p>
        <ol>
          <li>Jalankan <code>npm run db:setup</code> untuk membuat database dan data demo.</li>
          <li>Login lewat <code>POST /api/v1/auth/login</code>.</li>
          <li>Salin token, lalu kirim request <code>POST /api/v1/posts</code>.</li>
        </ol>
        <blockquote>Token default berlaku 7 hari, dapat diubah pada variabel JWT_EXPIRES_IN.</blockquote>
      `,
    },
    {
      page: 'berita',
      title: 'Tips Menulis Konten yang Mudah Dibaca',
      slug: 'tips-menulis-konten-yang-mudah-dibaca',
      category: 'tips',
      sorting: 2,
      hoursAgo: 5,
      content: `
        <p>Konten yang baik bukan hanya soal isi, tetapi juga kenyamanan membaca. Gunakan paragraf pendek,
        subjudul yang jelas, dan daftar berbutir untuk informasi yang saling berkaitan.</p>
        <h2>Struktur yang disarankan</h2>
        <ul>
          <li>Satu ide utama per paragraf.</li>
          <li>Maksimal 3-4 kalimat per paragraf.</li>
          <li>Gunakan gambar bila membantu pemahaman.</li>
        </ul>
        <p>Konten post disanitasi dengan <code>sanitize-html</code> sebelum disimpan ke database,
        sehingga tag berbahaya otomatis dibuang.</p>
      `,
    },
    {
      page: 'tentang-kami',
      title: 'Arsitektur Pages dan Post',
      slug: 'arsitektur-pages-dan-post',
      category: 'dokumentasi',
      sorting: 1,
      hoursAgo: 12,
      content: `
        <p>Struktur konten CMS ini mengikuti pola WordPress sederhana:</p>
        <ul>
          <li><code>pages</code> menyimpan navigator, URL, tema, dan metadata SEO.</li>
          <li><code>post</code> menyimpan konten yang menempel pada satu halaman lewat <code>pagesId</code>.</li>
          <li>Menghapus halaman yang masih memiliki post ditolak dengan HTTP <code>409</code>.</li>
        </ul>
      `,
    },
  ];

  for (const post of posts) {
    await connection.query(
      `INSERT INTO \`${DB_NAME}\`.post
         (\`usersGroupId\`, \`pagesId\`, \`category\`, \`slug\`, \`title\`,
          \`h1\`, \`h2\`, \`h3\`, \`h4\`, \`h5\`, \`h6\`, \`img\`,
          \`publishedDate\`, \`content\`, \`sorting\`, \`status\`, \`inputBy\`, \`updateBy\`)
       VALUES (0, ?, ?, ?, ?, ?, '', '', '', '', '', '', DATE_SUB(NOW(), INTERVAL ? HOUR), ?, ?, 1, ?, ?)`,
      [
        pageIds.get(post.page) || 0,
        post.category,
        post.slug,
        post.title,
        post.title,
        post.hoursAgo,
        post.content,
        post.sorting,
        authorId,
        authorId,
      ],
    );
  }

  console.log(`[SETUP] ${posts.length} post demo dibuat`);
}

/**
 * Menyelaraskan kolom/index yang dibutuhkan kode dengan tabel `pages` yang
 * sudah ada. `CREATE TABLE IF NOT EXISTS` tidak menambah kolom pada tabel lama,
 * jadi database hasil dump MIRREL versi sebelumnya perlu di-upgrade di sini.
 *
 * @param {import('mysql2/promise').Connection} connection
 * @returns {Promise<void>}
 */
async function syncPagesSchema(connection) {
  const [columns] = await connection.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'pages'`,
    [DB_NAME],
  );
  const existing = new Set(columns.map((row) => row.COLUMN_NAME));

  const additions = [
    { name: 'slug', ddl: "ADD COLUMN `slug` VARCHAR(250) NULL DEFAULT NULL AFTER `name`" },
    { name: 'href', ddl: "ADD COLUMN `href` VARCHAR(250) NOT NULL DEFAULT '' AFTER `sorting`" },
    { name: 'hrefTargetBlank', ddl: 'ADD COLUMN `hrefTargetBlank` TINYINT(4) NOT NULL DEFAULT 0 AFTER `href`' },
    // Kolom yang dipakai kode tapi bisa hilang pada database lama:
    // `presence` menyembunyikan halaman dari publik (tanpa ini semua halaman 404),
    // `ilock` menjaga PUT/DELETE (423).
    { name: 'presence', ddl: 'ADD COLUMN `presence` INT(1) NOT NULL DEFAULT 1 AFTER `hrefTargetBlank`' },
    { name: 'ilock', ddl: 'ADD COLUMN `ilock` TINYINT(4) NOT NULL DEFAULT 0 AFTER `pagesId`' },
  ];

  for (const column of additions) {
    if (!existing.has(column.name)) {
      await connection.query(`ALTER TABLE \`${DB_NAME}\`.pages ${column.ddl}`);
      console.log(`[SETUP] Kolom pages.${column.name} ditambahkan`);
    }
  }

  const [slugIndexes] = await connection.query(
    `SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'pages'
        AND COLUMN_NAME = 'slug' AND NON_UNIQUE = 0`,
    [DB_NAME],
  );

  if (!slugIndexes.length) {
    await connection.query(`ALTER TABLE \`${DB_NAME}\`.pages ADD UNIQUE INDEX \`uq_pages_slug\` (\`slug\`)`);
    console.log('[SETUP] Unique index pages.slug dibuat');
  }
}

/**
 * Menyelaraskan kolom editor yang dibutuhkan kode dengan tabel `post` yang
 * sudah ada. `CREATE TABLE IF NOT EXISTS` tidak menambah kolom pada tabel lama,
 * jadi database lama perlu ditambah `h6` (field editor ringkas terakhir).
 *
 * @param {import('mysql2/promise').Connection} connection
 * @returns {Promise<void>}
 */
async function syncPostSchema(connection) {
  const [columns] = await connection.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'post'`,
    [DB_NAME],
  );
  const existing = new Set(columns.map((row) => row.COLUMN_NAME));

  if (!existing.has('h6')) {
    await connection.query(
      `ALTER TABLE \`${DB_NAME}\`.post ADD COLUMN \`h6\` MEDIUMTEXT NOT NULL AFTER \`h5\``,
    );
    console.log('[SETUP] Kolom post.h6 ditambahkan');
  }
}

async function main() {
  assertSafeDatabaseName(DB_NAME);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  try {
    await runSchema(connection);
    await syncPagesSchema(connection);
    await syncPostSchema(connection);
    await seedUsers(connection);

    const authorId = await getAdminId(connection);

    if (authorId) {
      const pageIds = await seedPages(connection, authorId);
      await seedPosts(connection, authorId, pageIds);
    } else {
      console.log('[SETUP] Tidak ada user untuk inputBy/updateBy, seeding halaman & post dilewati');
    }

    console.log('\n[SETUP] Selesai. Akun demo:');
    console.log(`  admin  : ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
    console.log('  editor : editor@mirrel9.local / Editor#12345');
    console.log('\n[SETUP] Jalankan "npm run dev" lalu buka http://localhost:3000');
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('[SETUP] Gagal menyiapkan database:', error.message);
  process.exit(1);
});

