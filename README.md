# CMS MIRREL 9

Starter website **Express 5 + EJS + MySQL** dengan REST API dan halaman server-side rendering.
Semua kode mengikuti alur **router -> controller -> model**, dengan folder `helper` untuk fungsi
bantu dan folder `view` untuk template EJS.

Arsitektur konten mengikuti pola WordPress sederhana:

- `pages` = navigator/struktur menu (nama, url, tema, metadata SEO, hirarki `pagesId`).
- `post` = konten yang menempel pada satu halaman lewat relasi **`pages.id = post.pagesId` (1 to many)**.
- Tabel `articles` sudah **dihapus** dan tidak dipakai lagi.

## Struktur folder

```
server/
├── server.js                 # Bootstrap Express (EJS, helmet, cors, static, router, error handler)
├── .env / .env.example       # Konfigurasi port, database, JWT, dan session
├── database/
│   ├── schema.sql            # DDL tabel users_group, users, pages, post & label
│   └── setup.js              # Migrasi + seed data demo (npm run db:setup)
├── install/                  # Wizard instalasi database (semua kode di folder ini)
│   ├── index.js              # Router /install: langkah 1-3, CSRF, sesi in-memory
│   ├── lib/                  # database, env-file, validation, store, demo-content
│   ├── views/                # step-database, step-admin, step-finish, locked, disabled, error
│   └── public/install.css    # Styling wizard (mandiri, bukan public/assets/style.css)
├── helper/
│   ├── asyncHandler.js       # Wrapper handler async
│   ├── httpError.js          # Error dengan status HTTP
│   ├── response.js           # Format response { success, message, data, meta }
│   ├── jwt.js                # Sign & verify JWT
│   ├── password.js           # Hash & compare password (bcryptjs)
│   ├── sanitize.js           # Sanitasi HTML/teks (sanitize-html)
│   ├── slug.js               # slugify + slug unik
│   ├── pagination.js         # Parsing page/limit + meta
│   ├── navigation.js         # Menu/breadcrumb + pageHref & postHref (URL publik)
│   ├── theme.js              # Resolusi template halaman dari pages.themes (default pages.ejs)
│   └── format.js             # Format tanggal & potong teks untuk view
├── middleware/
│   ├── auth.middleware.js    # authenticate, optionalAuthenticate, authorize(role)
│   ├── session.middleware.js # loadSessionUser, requireSessionUser (login web)
│   ├── navigation.middleware.js # res.locals.navigation untuk semua view web
│   ├── validate.middleware.js# Output express-validator -> error 422
│   └── error.middleware.js   # Handler 404 & error terpusat
├── model/
│   ├── db.js                 # Connection pool mysql2
│   ├── user.model.js         # Query tabel users
│   ├── page.model.js         # Query tabel pages (navigator + slug/url publik)
│   └── post.model.js         # Query tabel post (konten di dalam halaman + pageSlug)
├── controller/
│   ├── api/                  # health, auth, page, post (JSON)
│   └── web/                  # home (landing page), post (list/detail), page (detail), auth (login)
├── router/
│   ├── index.js              # Mount /api/v1 dan halaman web
│   ├── api/                  # index, health, auth, page, post router
│   └── web/                  # index + auth.router.js (/login, /logout, /akun)
├── validation/
│   ├── auth.validation.js    # Aturan form login web (POST /login)
│   ├── page.validation.js    # Aturan express-validator endpoint /pages
│   └── post.validation.js    # Aturan express-validator endpoint /posts
├── view/
│   ├── home.ejs              # Fallback landing page + tema contoh (pages.themes = home)
│   ├── auth/login.ejs        # Form login (session), auth/account.ejs contoh halaman terkunci
│   ├── pages.ejs             # Template global halaman (landing page + /<slug>)
│   ├── posts.ejs             # Template global post: daftar (/post) + detail (/post/:slug, /<pageSlug>/<postSlug>)
│   ├── partials/             # head, navbar, footer (sengaja hanya 3)
│   └── error/404.ejs,500.ejs # Halaman error
└── public/assets/style.css   # Styling seluruh halaman
```

## Persiapan

```bash
cd server
npm install

# 1. Sesuaikan kredensial database pada .env (default: root tanpa password)
# 2. Buat database + tabel + data demo
npm run db:setup

# 3. Jalankan server
npm run dev      # nodemon
npm start        # production
```

Buka `http://localhost:3000`.

`npm run db:setup` menjalankan `database/schema.sql` lalu membuat data demo **tanpa menghapus**
data yang sudah ada: 2 user (admin/editor), 3 halaman (`beranda`, `berita`, `tentang-kami`), dan
4 post yang menempel ke halaman tersebut. Tabel `articles` tidak dibuat lagi. Nama database
mengikuti `DB_NAME` di `.env` (default `cms_mirrel9`).

Script ini juga menyelaraskan database lama: kolom `pages.slug`, `pages.href`,
`pages.hrefTargetBlank` dan unique index `pages.slug` ditambahkan otomatis bila belum ada, jadi
database hasil dump MIRREL versi sebelumnya cukup dijalankan sekali `npm run db:setup`.

## Wizard instalasi database (`/install`)

Selain CLI `npm run db:setup`, database bisa disiapkan lewat browser:

1. Jalankan server: `npm run dev`
2. Buka `http://localhost:3000/install`
3. **Langkah 1 - Koneksi database:** isi host, port, user, password, dan nama database.
   Tombol **Uji Koneksi** hanya mengetes koneksi; tombol **Buat Database & Lanjut** akan membuat
   database (bila belum ada) lalu menjalankan `database/schema.sql`.
4. **Langkah 2 - Akun administrator:** isi nama, email, dan password admin. Centang opsi data contoh
   untuk menambah 1 akun editor + 3 halaman + 4 post demo.
5. **Langkah 3 - Selesai:** ringkasan instalasi. Wizard menulis `.env` (termasuk `JWT_SECRET` dan
   `SESSION_SECRET` baru) dan penanda `install/installed.lock`.

Catatan wizard:

- Seluruh kode wizard berada di `server/install/` (router, view EJS, CSS, dan helper). Tidak ada
  controller atau view tambahan di `controller/` maupun `view/`; `server.js` hanya memasangnya
  dengan `app.use('/install', require('./install'))`.
- Jika `install/installed.lock` sudah ada, `/install` menampilkan halaman terkunci. Hapus file tersebut
  atau buka `/install?force=1` untuk instalasi ulang (skema dijalankan ulang, data lama tidak dihapus).
- Wizard otomatis nonaktif saat `NODE_ENV=production`. Hapus folder `install/` setelah deploy production.
- Restart server setelah instalasi agar nilai `.env` yang baru dipakai.

Variabel `.env` yang dipakai:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `PORT` | `3000` | Port HTTP server |
| `DB_HOST` / `DB_PORT` | `127.0.0.1` / `3306` | Lokasi MySQL/MariaDB |
| `DB_USER` / `DB_PASSWORD` | `root` / (kosong) | Kredensial database |
| `DB_NAME` | `cms_mirrel9` | Nama database |
| `JWT_SECRET` | - | **Wajib diganti** sebelum production (API) |
| `JWT_EXPIRES_IN` | `7d` | Masa berlaku token JWT |
| `SESSION_SECRET` | - | **Wajib diganti** sebelum production (session login web) |
| `SESSION_COOKIE_NAME` | `mirrel9.sid` | Nama cookie session website |

Akun demo hasil `npm run db:setup`:

| Role | Email | Password |
| --- | --- | --- |
| admin | `admin@mirrel9.local` | `Admin#12345` |
| editor | `editor@mirrel9.local` | `Editor#12345` |

## Halaman website (EJS)

| URL | View | Keterangan |
| --- | --- | --- |
| `GET /` | `view/<pages.themes>.ejs`, default `view/pages.ejs` | Halaman dengan `pages.landingPage = 1` beserta post miliknya (fallback `view/home.ejs` bila belum ada landing page); `?data=json` mengembalikan locals sebagai JSON |
| `GET /:pageSlug` | `view/<pages.themes>.ejs`, default `view/pages.ejs` | Halaman navigator dari `pages.slug` (`/berita`, `/tentang-kami`) + post milik halaman; `?data=json` mengembalikan locals sebagai JSON |
| `GET /:pageSlug/:postSlug` | `view/posts.ejs` | Detail post di dalam halaman, mis. `/berita/panduan-cepat-rest-api-dengan-jwt`; post wajib milik halaman tersebut |
| `GET /post` | `view/posts.ejs` | Daftar semua post, pencarian (`?search=`), pagination (`?page=`) |
| `GET /post/:slug` | `view/posts.ejs` | Detail post lewat URL umum (tetap dipertahankan) |
| `GET /p/:url` | - | Redirect `301` ke `/<slug>` (kompatibilitas kolom `pages.url` lama) |
| `GET /artikel`, `/artikel/:slug` | - | Redirect `301` ke `/post` (kompatibilitas url lama) |
| `GET /login` | `view/auth/login.ejs` | Form login website; user yang sudah punya session dialihkan ke `/akun` (atau `?next=`) |
| `POST /login` | - | Cocokkan `users.email` + bcrypt, lalu simpan `req.session.user` dan redirect |
| `POST /logout` | - | Hapus session + cookie, redirect `/login?logout=1` |
| `GET /akun` | `view/auth/account.ejs` | Contoh halaman terkunci (`requireSessionUser`), menampilkan isi session |

Menu website dibangun dari tabel `pages` (`status = 1`, `presence = 1`) oleh
`middleware/navigation.middleware.js`; halaman `landingPage = 1` dilewati karena brand sudah
mengarah ke `/`. Middleware menyimpan baris flat di `res.locals.navigationRows` dan tree-nya di
`res.locals.navigation`, lalu `page.controller.renderPage` mengirim `navigation` (tree) bersama
`page`, `posts`, `breadcrumb`, `children`, dan `pagination` dalam **satu objek locals** — view
cukup membaca locals tersebut dan tidak query/ambil data dari tempat lain. Karena middleware sudah
mengambil barisnya, halaman `pages` tidak melakukan query `pages` kedua. Jika database belum siap,
halaman welcome tetap tampil dan menampilkan panduan `npm run db:setup`.

Template halaman mengikuti kolom `pages.themes`: `home` memakai `view/home.ejs`, nilai lain
memakai `view/<themes>.ejs`, sedangkan nilai kosong, `default`, atau tema yang filenya tidak ada
memakai `view/pages.ejs` sebagai template default halaman. Landing page `/` mengikuti aturan yang
sama karena dirender lewat `controller/web/page.controller.js` (`renderPage`). Resolusi tema ada
di `helper/theme.js`; nama tema dibatasi huruf/angka/`-`/`_` sehingga tidak bisa menunjuk file di
luar folder `view/`.

Untuk melihat data mentah, tambahkan `?data=json` pada `/` atau `/<slug>` (mis.
`/?data=json`, `/berita?data=json&page=1`): response berisi locals halaman (`title`, `page`,
`theme`, `databaseError`, `navigation`, `posts`, `breadcrumb`, `children`, `pagination`) sebagai
JSON tanpa merender EJS. Error 404/500 juga dibalas JSON bila `?data=json` dikirim (lihat
`helper/request.js`).

Slug yang dipakai router sehingga tidak boleh dipakai halaman: `post`, `artikel`, `p`, `login`,
`logout`, `akun`, `install`, `api`, dan `assets`. Pencocokan `pages.slug` mengikuti collation
`utf8mb4_general_ci` (tidak case-sensitive), jadi `/tentang-kami` tetap menemukan slug
`tentang-Kami`.

## Login website (session)

Halaman website memakai **session**, bukan JWT (JWT tetap dipakai `/api/v1`).

```
GET  /login   -> form (email + password)
POST /login   -> validation/auth.validation.js -> controller/web/auth.controller.js
                 userModel.findByEmail -> bcrypt verifyPassword
                 -> req.session.regenerate() -> req.session.user = { id, name, email, role, loginAt }
                 -> redirect `next` (internal saja) atau /akun
POST /logout  -> req.session.destroy() + clearCookie -> /login?logout=1
GET  /akun    -> middleware/session.middleware.js requireSessionUser (tamu -> /login?next=/akun)
```

Session disetel di `server.js` (`express-session`, cookie `mirrel9.sid`, `httpOnly`, `sameSite=lax`,
`secure` hanya saat `NODE_ENV=production`, umur 1 jam). `middleware/session.middleware.js`
menyalin `req.session.user` ke `res.locals.sessionUser`, sehingga `partials/navbar.ejs` bisa
menampilkan nama user + tombol **Keluar** atau tautan **Masuk** tanpa mengubah controller.

| Catatan penting | Keterangan |
| --- | --- |
| `SESSION_SECRET` | Wajib diganti di production; tanpa itu dipakai nilai default di `server.js`. |
| Penyimpanan session | Masih **MemoryStore** (default express-session): hilang saat server restart dan tidak cocok untuk multi-proses. Untuk production pasang store seperti `express-mysql-session`/Redis. |
| Isi session | Hash password tidak pernah masuk session; hanya `id`, `name`, `email`, `role`, `loginAt`. |
| `?next=` | Hanya menerima path internal (`/akun`); nilai seperti `//evil.example` diabaikan (anti open redirect). |
| Logout | Memakai `POST` agar tidak bisa dipicu lewat tautan/GET (mengurangi risiko logout CSRF). |
| Proteksi halaman | Tambahkan `requireSessionUser` pada route web yang butuh login. |

## REST API v1

Base URL: `/api/v1`

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| GET | `/health` | Publik | Status aplikasi & database |
| POST | `/auth/register` | Publik | Registrasi user (role `user`) |
| POST | `/auth/login` | Publik | Login, mengembalikan JWT |
| GET | `/auth/me` | Bearer token | Profil user login |
| POST | `/auth/logout` | Bearer token | Info logout (token dihapus di client) |
| GET | `/pages` | Publik / token | List halaman; `page`, `limit`, `search`, `status`, `presence`, `landingPage`, `pagesId` |
| GET | `/pages/:id` | Publik / token | Detail halaman |
| GET | `/pages/:id/posts` | Publik / token | Post milik satu halaman (`pages.id = post.pagesId`) |
| POST | `/pages` | admin / editor | Membuat halaman |
| PUT | `/pages/:id` | admin / editor | Memperbarui halaman (parsial) |
| DELETE | `/pages/:id` | admin / editor | Menghapus halaman |
| GET | `/posts` | Publik / token | List post; `page`, `limit`, `search`, `status`, `pagesId`, `usersGroupId`, `category` |
| GET | `/posts/:id` | Publik / token | Detail post |
| POST | `/posts` | admin / editor | Membuat post |
| PUT | `/posts/:id` | admin / editor | Memperbarui post (parsial) |
| DELETE | `/posts/:id` | admin / editor | Menghapus post |

Catatan: endpoint `/articles` sudah **dihapus**; seluruh konten dikelola lewat `/posts`.

Catatan halaman (`pages`): pengunjung hanya melihat halaman dengan `status=1` dan `presence=1`.
User dengan token melihat semua dan boleh memakai `?status=0|1|all`, `?presence=0|1|all`,
`?landingPage=0|1|all`, `?pagesId=<id induk>`. Kolom `slug` (unik) adalah URL publik halaman:
dibuat otomatis dari `name` (`Tentang Kami` -> `tentang-kami`, duplikat menjadi
`tentang-kami-2`) dan hanya boleh satu segmen karena dipakai sebagai `/<slug>`. Kolom `url` tetap
dipertahankan untuk kompatibilitas URL lama `/p/<url>` dan boleh berisi segmen
(`produk/unggulan`). Halaman dengan `ilock=1` tidak bisa diubah/dihapus (HTTP `423`) kecuali
mengirim `{"ilock": 0}` untuk membuka kunci. `DELETE` mengembalikan `409` selama halaman masih
memiliki sub-halaman **atau** masih memiliki post (`post.pagesId`), jadi pindahkan/hapus post
terlebih dahulu.

Catatan post (`post`): pengunjung hanya melihat post dengan `status=1`. User dengan token melihat
semua dan boleh memakai `?status=0|1|all`, `?pagesId=<id halaman>`, `?usersGroupId=<id grup>`,
`?category=<kategori>`, serta `?search=` (mencari `title` dan `slug`). Kolom `slug` dibuat otomatis
dari `title` (`Judul Post` -> `judul-post`, duplikat menjadi `judul-post-2`) dan wajib unik. Urutan
daftar: `sorting` ASC lalu `publishedDate` terbaru. Kolom `h1`-`h5`, `img`, dan `content` disimpan
sebagai teks/HTML (HTML dibersihkan dengan `sanitize-html`), sedangkan `publishedDate` menerima
ISO 8601 (`2026-01-31T10:00:00Z`) atau format MySQL (`2026-01-31 10:00:00`). `pagesId` yang tidak
ada ditolak dengan `422`; `pagesId = 0` berarti post belum menempel ke halaman mana pun.

Endpoint `/pages/:id/posts` memaksa filter `pagesId` dari parameter sehingga isinya selalu post
milik halaman tersebut. Pengunjung juga menerima `404` bila halamannya tidak aktif/tidak tampil.

### Format response

```json
{
  "success": true,
  "message": "Daftar post",
  "data": [],
  "meta": { "page": 1, "limit": 10, "total": 0, "totalPages": 0, "hasPrevPage": false, "hasNextPage": false }
}
```

Error validasi mengembalikan `422` dengan array `errors` berisi `{ field, location, message }`.

### Contoh pemakaian

```bash
# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@mirrel9.local\",\"password\":\"Admin#12345\"}"

# Buat halaman (ganti <TOKEN>)
curl -X POST http://localhost:3000/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d "{\"name\":\"Tentang Kami\",\"metadataDescription\":\"Profil perusahaan\",\"sorting\":1}"

# Daftar semua halaman (termasuk yang nonaktif) + filter sub-halaman
curl "http://localhost:3000/api/v1/pages?status=all&pagesId=1" \
  -H "Authorization: Bearer <TOKEN>"

# Buat post yang menempel ke halaman id 1 (ganti <TOKEN>)
curl -X POST http://localhost:3000/api/v1/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d "{\"title\":\"Rilis Versi 9\",\"category\":\"berita\",\"pagesId\":1,\"content\":\"<p>Isi post</p>\",\"status\":1}"

# Daftar post + filter kategori & pencarian
curl "http://localhost:3000/api/v1/posts?page=1&limit=5&category=berita&search=rilis"

# Post milik satu halaman (relasi pages.id = post.pagesId)
curl "http://localhost:3000/api/v1/pages/1/posts?limit=20"
```

## Menambah fitur baru

1. Tambah tabel di `database/schema.sql` (dan seed di `database/setup.js` bila perlu).
2. Buat model di `model/` yang memakai `db.query()`.
3. Buat controller (API di `controller/api/`, halaman di `controller/web/`).
4. Daftarkan route baru di `router/api/` atau `router/web/`.
5. Buat view EJS di `view/` dan gunakan partials yang sudah ada.

Endpoint yang punya relasi ke halaman sebaiknya meniru `/pages/:id/posts`: validasi dulu halaman
induknya, lalu paksa filter `pagesId` dari parameter (bukan dari query string).

## Keamanan yang sudah diterapkan

- `helmet` dengan Content Security Policy (tanpa inline script/style).
- `cors`, limit ukuran body JSON/urlencoded (`1mb`).
- Password di-hash dengan `bcryptjs` (10 salt rounds).
- Autentikasi JWT untuk REST API + pembatasan role (`admin`, `editor`).
- Login website memakai session (`express-session`): cookie `httpOnly`, `sameSite=lax`,
  `secure` di production, session di-regenerate setelah login, `?next=` dibatasi ke path internal.
- Validasi input memakai `express-validator`.
- Konten post disanitasi dengan `sanitize-html` sebelum disimpan.
- Query SQL selalu memakai parameter binding (anti SQL injection).
- Error internal tidak membocorkan stack trace saat `NODE_ENV=production`.
