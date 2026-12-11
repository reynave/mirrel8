/**
 * Membuat slug ramah URL dari sebuah teks.
 *
 * @param {string} value
 * @returns {string} contoh: "Hello Dunia CMS!" -> "hello-dunia-cms"
 */
function slugify(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Membuat slug unik. Jika kandidat sudah dipakai, tambahkan akhiran angka.
 *
 * @param {string} value - teks dasar slug
 * @param {(candidate: string) => Promise<boolean>} isTaken - cek ketersediaan slug
 * @param {{ fallback?: string }} options
 * @returns {Promise<string>}
 */
async function uniqueSlug(value, isTaken, { fallback = 'post' } = {}) {
  const base = slugify(value) || fallback;
  let candidate = base;
  let counter = 1;

  while (await isTaken(candidate)) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }

  return candidate;
}

module.exports = { slugify, uniqueSlug };
