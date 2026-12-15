# Quill (version reference)

The post detail page (`themes/view/posts.ejs`) loads Quill 2.0.3 directly from the jsDelivr CDN:

| Asset | Tag in | Version | URL |
| --- | --- | --- | --- |
| CSS Snow | `system/view/admin/partials/quill-footer.ejs` | 2.0.3 | https://cdn.jsdelivr.net/npm/quill@2.0.3/dist/quill.snow.css |
| JS core | `system/view/admin/partials/quill-footer.ejs` | 2.0.3 | https://cdn.jsdelivr.net/npm/quill@2.0.3/dist/quill.js |

Every CDN tag uses a pinned version + SRI `integrity` sha384 + `crossorigin="anonymous"`.
`system/view/admin/partials/quill-footer.ejs` also loads
`<script src="/admin/js/posts-editor.js"></script>` and is included at the end of
`themes/view/posts.ejs` (and the example `themes/view/about.ejs`) through
`<%- include('./../../system/view/admin/partials/quill-footer') %>`. The footer is an internal
system partial (`system/view/admin/partials/`, do not edit it from a theme). CSP is disabled in
`server.js` (`contentSecurityPolicy: false`) so external CDNs can be used freely.
The browser init lives in `public/admin/js/posts-editor.js`: each `[data-mirrel-editor]` holder
(rendered by `system/view/admin/partials/quill-editor.ejs`, unique random `id`) carries the initial
content (`post.content`, escaped by EJS), and the toolbar is configured in the `modules.toolbar`
option. The script initialises every holder on the page and finds its buttons/status inside the
same `[data-mirrel-editor-widget]` wrapper.
UMD global name: `Quill`.

There is no locally vendored copy at the moment. To drop the CDN, download
`quill.js` and `quill.snow.css` into `public/assets/vendor/quill/`, then change the URLs in
`system/view/admin/partials/quill-footer.ejs` to `/assets/vendor/quill/<file>` (remove
`integrity` / `crossorigin` for local files). Never edit the contents of the vendor file. To
upgrade the version, change the URL + `integrity` in `quill-footer.ejs` (recompute the `sha384`
hash from the new CDN bytes) and update the table above.

Runtime notes:

* Quill 2.0.3 uses the Snow theme; the Snow CSS must be loaded for the toolbar and editor area to render correctly.
* The editor stores semantic HTML (`quill.getSemanticHTML()`), the same format as the
  `post.content` column, and it passes `cleanHtml()` (`system/helper/sanitize.js`).
* The image button handler uses `http(s)://` URLs (not base64 data URLs) so the URL is not stripped
  by `cleanHtml()` when the content is saved through the API.
* CSP is disabled in `server.js`, so there is no allowlist to maintain when loading
  external scripts/styles.

License: Quill BSD-3-Clause (see the `license` field on npm for the version pinned in the table above).
