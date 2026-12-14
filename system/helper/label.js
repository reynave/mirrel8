const labelModel = require('../model/label.model');

/**
 * Helper tabel `label` untuk theme controller dan kode server.
 * Satu label = baris `name` -> `content` (opsional `href`).
 *
 * `label(name, fallback)` juga auto-insert bila `name` belum ada di tabel:
 * - `content` diisi `fallback`; jika `fallback` kosong/tidak diisi, `content` = `name`;
 * - bila baris ada tapi `content`-nya masih kosong, `content` diisi nilai default itu;
 * - bila database belum siap, nilai default dikembalikan tanpa insert.
 *
 * Contoh di `themes/controller/<view>.controller.js`:
 *   const siteName = await context.label('site_name', 'MIRREL 9');
 *   const semuaLabel = await context.label.all();        // { site_name: '...', ... }
 *   const labelLengkap = await context.label.row('site_name'); // { id, name, content, href } | null
 */

/**
 * Ambil `content` label berdasarkan `name`.
 * Bila label belum ada (atau `content`-nya kosong), baris disiapkan otomatis
 * dengan nilai default: `fallback` bila diisi, atau `name` bila fallback kosong.
 *
 * @param {string} name
 * @param {string} [fallback]
 * @returns {Promise<string>}
 */
async function get(name, fallback = '') {
  const key = String(name == null ? '' : name).trim();
  if (!key) return fallback;

  const rawFallback = fallback == null ? '' : String(fallback);
  const defaultValue = rawFallback.trim() === '' ? key : rawFallback;

  try {
    const existing = await labelModel.findByName(key);

    if (existing && existing.content != null && String(existing.content).trim() !== '') {
      return String(existing.content);
    }

    if (existing) {
      await labelModel.fillEmptyContent(existing.id, defaultValue);
    } else {
      const created = await labelModel.createIfMissing(key, defaultValue);

      if (!created) {
        const winner = await labelModel.findByName(key);
        if (winner && winner.content != null && String(winner.content).trim() !== '') {
          return String(winner.content);
        }
      }
    }

    return defaultValue;
  } catch (error) {
    return defaultValue;
  }
}

/**
 * Ambil baris label lengkap (`id`, `name`, `content`, `href`) atau null.
 * Mengembalikan null bila label tidak ada atau database belum siap.
 *
 * @param {string} name
 * @returns {Promise<object|null>}
 */
async function row(name) {
  const key = String(name == null ? '' : name).trim();
  if (!key) return null;

  try {
    return await labelModel.findByName(key);
  } catch (error) {
    return null;
  }
}

/**
 * Semua label sebagai object `{ name: content }`.
 * Mengembalikan object kosong bila database belum siap.
 *
 * @returns {Promise<Record<string, string>>}
 */
async function all() {
  try {
    const rows = await labelModel.findAll();
    const result = {};

    rows.forEach((item) => {
      if (!item || !item.name) return;
      result[item.name] = item.content == null ? '' : String(item.content);
    });

    return result;
  } catch (error) {
    return {};
  }
}

// Diekspor sebagai fungsi utama `label(name, fallback)` sekaligus punya method:
// `label.get`, `label.row`, `label.all`.
get.get = get;
get.row = row;
get.all = all;

module.exports = get;
