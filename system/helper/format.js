const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/**
 * Format tanggal dari MySQL ("2026-01-31 08:15:00") atau Date.
 *
 * @param {string|Date|null} value
 * @param {{ withTime?: boolean }} options
 * @returns {string} contoh: "31 Januari 2026"
 */
function formatDate(value, { withTime = false } = {}) {
  if (!value) return '-';

  const date = value instanceof Date ? value : new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);

  const base = `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  if (!withTime) return base;

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${base} ${hours}:${minutes}`;
}

/**
 * Memotong teks panjang agar rapi di kartu/daftar.
 *
 * @param {string} value
 * @param {number} length
 * @returns {string}
 */
function truncate(value, length = 160) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (text.length <= length) return text;
  return `${text.slice(0, length).trimEnd()}...`;
}

module.exports = { formatDate, truncate };
