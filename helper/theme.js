const fs = require('fs');
const path = require('path');

/**
 * Resolusi template halaman dari kolom `pages.themes`.
 *
 * Aturan (lihat AI-AGENT/agent-server.md bagian view):
 * - `pages.themes` kosong -> `view/pages.ejs` (template default halaman).
 * - `pages.themes = 'home'` -> `view/home.ejs`, dst: nama tema = nama file di `view/`.
 * - Tema yang tidak aman/tidak punya file -> fallback `view/pages.ejs`.
 */

/** Template default halaman (view/pages.ejs). */
const DEFAULT_PAGE_VIEW = 'pages';

/** Folder view utama; semua tema halaman berupa `view/<theme>.ejs`. */
const VIEWS_DIR = path.join(__dirname, '..', 'view');

/** Hanya nama file view yang aman: huruf/angka/garis, tanpa path & ekstensi. */
const SAFE_THEME = /^[a-z0-9][a-z0-9_-]*$/;

/** Tema yang sudah diperingatkan agar log tidak banjir tiap request. */
const warnedThemes = new Set();

/**
 * Normalisasi nilai `pages.themes` menjadi nama tema (lowercase, trim).
 *
 * @param {unknown} theme
 * @returns {string}
 */
function normalizeTheme(theme) {
  return String(theme == null ? '' : theme).trim().toLowerCase();
}

/**
 * Cek apakah `view/<name>.ejs` benar-benar ada.
 *
 * @param {string} name - nama tema yang sudah dinormalisasi
 * @param {string} [viewsDir] - folder view (default `server/view`)
 * @returns {boolean}
 */
function pageViewExists(name, viewsDir = VIEWS_DIR) {
  if (!SAFE_THEME.test(name)) return false;

  try {
    return fs.existsSync(path.join(viewsDir, `${name}.ejs`));
  } catch (error) {
    return false;
  }
}

/**
 * Tentukan nama view (tanpa `.ejs`) untuk sebuah halaman.
 *
 * @param {unknown} theme - nilai `pages.themes`
 * @param {string} [viewsDir] - folder view (biasanya `req.app.get('views')`)
 * @returns {string} nama view yang siap dipakai `res.render()`
 */
function resolvePageView(theme, viewsDir = VIEWS_DIR) {
  const name = normalizeTheme(theme);

  // Kosong (kolom default) dan alias `default` (data demo) memakai template halaman.
  if (!name || name === 'default') return DEFAULT_PAGE_VIEW;
  if (pageViewExists(name, viewsDir)) return name;

  if (!warnedThemes.has(name)) {
    warnedThemes.add(name);
    console.warn(
      `[WEB] Tema "${name}" tidak tersedia (butuh file view/${name}.ejs); memakai "${DEFAULT_PAGE_VIEW}".`,
    );
  }

  return DEFAULT_PAGE_VIEW;
}

module.exports = {
  DEFAULT_PAGE_VIEW,
  VIEWS_DIR,
  normalizeTheme,
  pageViewExists,
  resolvePageView,
};
