/**
 * Utilitas pagination untuk REST API maupun view EJS.
 */

function toPositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 1) return fallback;
  return parsed;
}

/**
 * @param {object} query - req.query
 * @param {{ defaultLimit?: number, maxLimit?: number }} options
 * @returns {{ page: number, limit: number, offset: number }}
 */
function getPagination(query = {}, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const page = toPositiveInt(query.page, 1);
  const limit = Math.min(maxLimit, toPositiveInt(query.limit, defaultLimit));

  return { page, limit, offset: (page - 1) * limit };
}

/**
 * @param {{ page: number, limit: number, total: number }} params
 * @returns {{ page: number, limit: number, total: number, totalPages: number, hasPrevPage: boolean, hasNextPage: boolean }}
 */
function buildMeta({ page, limit, total }) {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;

  return {
    page,
    limit,
    total,
    totalPages,
    hasPrevPage: page > 1,
    hasNextPage: page < totalPages,
  };
}

module.exports = { getPagination, buildMeta };
