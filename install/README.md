# Wizard Instalasi Database (MIRREL 9)

Folder ini berisi **seluruh** kode wizard instalasi database: router, view EJS, CSS, dan helper.
Tidak ada system/controller/view installer di luar folder ini.

## Cara pakai

1. `npm run dev` dari folder `server`
2. Buka `http://localhost:3000/install`
3. Langkah 1 (koneksi database) -> Langkah 2 (akun admin) -> Langkah 3 (selesai)

## Alur teknis

| Langkah | Route | Yang dilakukan |
| --- | --- | --- |
| 1 | `GET/POST /install/database` | Uji koneksi MySQL, `CREATE DATABASE IF NOT EXISTS`, jalankan `system/database/schema.sql` |
| 2 | `GET/POST /install/admin` | Upsert akun admin (bcrypt), opsional akun editor + 3 halaman + 4 post demo |
| 3 | `GET /install/selesai` | Ringkasan + tulis `.env` dan `install/installed.lock` |

## Berkas

- `index.js` - router Express, CSRF double-check, sesi in-memory, alur 3 langkah.
- `lib/database.js` - koneksi mysql2 langsung (bukan pool aplikasi), eksekusi skema, seed demo.
- `lib/env-file.js` - baca/tulis `.env` (key lain dipertahankan), generate `JWT_SECRET`, lock file.
- `lib/validation.js` - validasi form tanpa dependency tambahan.
- `lib/store.js` - penyimpanan sesi wizard di memori (TTL 30 menit).
- `lib/demo-content.js` - konten 3 halaman demo + 4 post demo (`pages` -> `post`).
- `views/` - `step-database`, `step-admin`, `step-finish`, `locked`, `disabled`, `error` + `partials/`.
- `public/install.css` - styling wizard, disajikan sebagai `/install/install.css`.

## Keamanan

- CSRF token per sesi (hidden field `_csrf`, dibandingkan dengan `timingSafeEqual`).
- `Cache-Control: no-store` untuk semua halaman wizard.
- Nonaktif total saat `NODE_ENV=production`.
- Setelah instalasi sukses, wizard terkunci oleh `installed.lock` (di-gitignore).
- Nama database divalidasi `^[A-Za-z0-9_]{1,64}$` sebelum dipakai pada identifier SQL.

## Alternatif CLI

`npm run db:setup` (file `system/database/setup.js`) menjalankan skema + seed data demo tanpa UI.
