-- ---------------------------------------------------------------------------
-- Skema database CMS MIRREL 9
-- Sumber kebenaran struktur: mirrel9_db.sql (dump database live) di root project.
-- Jalankan lewat: npm run db:setup  (atau import file ini manual)
--
-- Arsitektur konten:
--   pages  = navigator / struktur menu / halaman
--   post   = konten yang menempel pada satu halaman (pages.id = post.pagesId, 1:N)
--   widget = konten widget (pagesId NULL = global, atau menempel ke satu halaman)
-- Tabel `articles` sudah tidak dipakai dan dihapus dari skema.
-- ---------------------------------------------------------------------------

CREATE DATABASE IF NOT EXISTS `cms_mirrel9`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE `cms_mirrel9`;

-- ---------------------------------------------------------------------------
-- Tabel users_group
-- Grup user beserta izin CRUD (c/r/u/d) yang dipakai tabel `users`.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users_group` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `c` TINYINT(4) NOT NULL DEFAULT 1,
  `r` TINYINT(4) NOT NULL DEFAULT 1,
  `u` TINYINT(4) NOT NULL DEFAULT 1,
  `d` TINYINT(4) NOT NULL DEFAULT 1,
  `inputDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updateDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------------
-- Tabel users
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'editor', 'user') NOT NULL DEFAULT 'user',
  `usersGroupId` INT(11) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_group` (`usersGroupId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------------
-- Tabel pages
-- Navigator/struktur menu bergaya WordPress. endpoint: /api/v1/pages
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pages` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `pagesId` INT(6) NOT NULL DEFAULT 0,
  `ilock` TINYINT(4) NOT NULL DEFAULT 0,
  `landingPage` TINYINT(4) NOT NULL DEFAULT 0,
  `status` INT(1) NOT NULL DEFAULT 1,
  `post` INT(6) NOT NULL DEFAULT 0,
  `name` VARCHAR(250) NOT NULL DEFAULT '',
  `slug` VARCHAR(250) NULL DEFAULT NULL,
  `url` VARCHAR(250) NOT NULL DEFAULT '',
  `themes` VARCHAR(250) NOT NULL DEFAULT '',
  `metadataDescription` VARCHAR(250) NOT NULL DEFAULT '',
  `metadataKeywords` VARCHAR(250) NOT NULL DEFAULT '',
  `metadataImage` VARCHAR(250) NOT NULL,
  `sorting` INT(3) NOT NULL DEFAULT 999,
  `href` VARCHAR(250) NOT NULL DEFAULT '',
  `hrefTargetBlank` TINYINT(4) NOT NULL DEFAULT 0,
  `presence` INT(1) NOT NULL DEFAULT 1,
  `inputDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updateDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `inputBy` INT(11) NOT NULL,
  `updateBy` INT(11) NOT NULL,
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `uq_pages_slug` (`slug`),
  KEY `idx_pages_parent` (`pagesId`),
  KEY `idx_pages_url` (`url`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------------
-- Tabel post
-- Konten yang menempel pada satu halaman (`pagesId` -> `pages`.`id`, 1:N).
-- endpoint: /api/v1/posts dan /api/v1/pages/:id/posts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `post` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `usersGroupId` INT(11) NOT NULL DEFAULT 0,
  `pagesId` INT(11) NOT NULL DEFAULT 0,
  `category` VARCHAR(250) NOT NULL DEFAULT '',
  `slug` VARCHAR(250) NOT NULL,
  `title` VARCHAR(250) NOT NULL,
  `h1` MEDIUMTEXT NOT NULL COMMENT 'as title or name of post',
  `h2` MEDIUMTEXT NOT NULL,
  `h3` MEDIUMTEXT NOT NULL,
  `h4` MEDIUMTEXT NOT NULL,
  `h5` MEDIUMTEXT NOT NULL,
  `h6` MEDIUMTEXT NOT NULL,
  `img` MEDIUMTEXT NOT NULL,
  `publishedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `content` MEDIUMTEXT NOT NULL,
  `sorting` SMALLINT(6) NOT NULL DEFAULT 999,
  `status` TINYINT(4) NOT NULL DEFAULT 1,
  `inputDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `inputBy` INT(11) NOT NULL,
  `updateDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updateBy` INT(11) NOT NULL,
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_post_pages` (`pagesId`),
  KEY `idx_post_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------------
-- Tabel label
-- Teks label/UI multi-bahasa (dipakai template untuk mengganti teks statis).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `label` (
  `id` INT(8) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(50) NOT NULL DEFAULT '',
  `content` TEXT NOT NULL,
  `href` VARCHAR(250) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------------
-- Tabel widget
-- Konten widget global (`pagesId` NULL) atau menempel pada satu halaman.
-- Data awal sengaja kosong; dibaca lewat `context.widgets(category)`
-- (widget default dibuat otomatis bila category belum punya data).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `widget` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `pagesId` INT(11) DEFAULT NULL,
  `category` VARCHAR(250) NOT NULL DEFAULT '',
  `title` VARCHAR(250) NOT NULL,
  `h1` MEDIUMTEXT NOT NULL COMMENT 'as title or name of post',
  `h2` MEDIUMTEXT NOT NULL,
  `h3` MEDIUMTEXT NOT NULL,
  `h4` MEDIUMTEXT NOT NULL,
  `h5` MEDIUMTEXT NOT NULL,
  `h6` MEDIUMTEXT NOT NULL,
  `img` MEDIUMTEXT NOT NULL,
  `href` VARCHAR(250) NOT NULL,
  `content` MEDIUMTEXT NOT NULL,
  `publishedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sorting` SMALLINT(6) NOT NULL DEFAULT 999,
  `status` TINYINT(4) NOT NULL DEFAULT 1,
  `inputDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `inputBy` INT(11) NOT NULL,
  `updateDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updateBy` INT(11) NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ---------------------------------------------------------------------------
-- Tabel clipboard
-- Catatan setiap gambar yang di-paste ke editor Quill
-- (`POST /api/v1/uploads/clipboard`). `tableName` + `tableField` + `tableId`
-- menunjuk kolom konten pemilik gambar (editor post: `post` / `content` /
-- `post.id`), dan `fileName` menyimpan nama file gambar clipboard
-- (`<uuid>.<ext>`). File fisiknya ada di `public/upload/clipboard/`.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `clipboard` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `publishedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `tableName` VARCHAR(50) NOT NULL DEFAULT '',
  `tableField` VARCHAR(50) NOT NULL DEFAULT '',
  `tableId` INT(11) NOT NULL,
  `fileName` VARCHAR(250) NOT NULL DEFAULT '',
  `presence` TINYINT(4) NOT NULL DEFAULT 1,
  `inputDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `inputBy` INT(11) NOT NULL,
  `updateDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updateBy` INT(11) NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
