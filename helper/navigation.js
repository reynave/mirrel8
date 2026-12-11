/**
 * Navigation helpers for the public site.
 * `pages` is the navigator: only rows with `status = 1` and `presence = 1` are
 * rendered, ordered by `sorting` then `id`.
 */

/**
 * Public link for one page. A custom `href` wins, then the landing page (which
 * the navbar renders as the brand "/"), then `slug` -> `/<slug>`. The legacy
 * `url` column is still honoured through the old `/p/<url>` route.
 *
 * @param {object} page
 * @returns {string}
 */
function pageHref(page) {
  const href = String(page.href || '').trim();
  if (href) return href;

  if (Number(page.landingPage) === 1) return '/';

  const slug = String(page.slug || '').trim().replace(/^\/+|\/+$/g, '');
  if (slug) return `/${slug}`;

  const url = String(page.url || '').trim().replace(/^\/+|\/+$/g, '');
  return url ? `/p/${url}` : '/';
}

/**
 * Public link for one post. The canonical shape is `/<pageSlug>/<postSlug>`
 * (page first, post second); `/post/<postSlug>` stays as a fallback for posts
 * that are not attached to a page.
 *
 * @param {object} post - needs `slug` and, ideally, `pageSlug`
 * @returns {string}
 */
function postHref(post) {
  const slug = String(post.slug || '').trim().replace(/^\/+|\/+$/g, '');
  if (!slug) return '/post';

  const pageSlug = String(post.pageSlug || '').trim().replace(/^\/+|\/+$/g, '');
  return pageSlug ? `/${pageSlug}/${slug}` : `/post/${slug}`;
}

/**
 * Build a nested menu from flat `pages` rows.
 *
 * @param {Array<object>} pages
 * @returns {Array<object>} root nodes; each node has `href` and `children`
 */
function buildNavigation(pages) {
  const byId = new Map();
  const roots = [];

  (pages || []).forEach((page) => {
    byId.set(page.id, { ...page, href: pageHref(page), children: [] });
  });

  byId.forEach((node) => {
    const parent = node.pagesId ? byId.get(node.pagesId) : null;

    if (parent && parent.id !== node.id) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}

/**
 * Build the parent chain (root -> page) for breadcrumbs.
 *
 * @param {Array<object>} pages - flat rows, same order as the navigation
 * @param {object} page
 * @returns {Array<object>}
 */
function findBreadcrumb(pages, page) {
  const byId = new Map((pages || []).map((item) => [item.id, item]));
  const trail = [];
  let cursor = page;
  let depth = 0;

  while (cursor && depth <= byId.size) {
    trail.unshift(cursor);
    cursor = cursor.pagesId ? byId.get(cursor.pagesId) : null;
    depth += 1;
  }

  return trail;
}

module.exports = { pageHref, postHref, buildNavigation, findBreadcrumb };
