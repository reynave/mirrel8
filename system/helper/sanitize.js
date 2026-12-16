const sanitizeHtml = require('sanitize-html');

const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'blockquote',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'img', 'figure',
  'figcaption', 'code', 'pre', 'hr', 'table', 'thead', 'tbody',
  'tr', 'th', 'td',
];

/**
 * Membersihkan konten HTML dari tag/atribut berbahaya (anti XSS).
 * Dipakai saat menyimpan konten post.
 *
 * @param {string} html
 * @returns {string}
 */
function cleanHtml(html) {
  return sanitizeHtml(String(html ?? ''), {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height'],
      code: ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }),
    },
  }).trim();
}

/**
 * Mengubah input menjadi teks biasa (semua tag dibuang).
 *
 * @param {string} value
 * @returns {string}
 */
function cleanText(value) {
  return sanitizeHtml(String(value ?? ''), {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
}

module.exports = { cleanHtml, cleanText };
