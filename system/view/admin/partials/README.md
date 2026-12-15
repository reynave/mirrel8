# Internal admin partials (`system/view/admin/partials`)

Internal EJS partials owned by the core system. **Users/theme developers must not edit
or move files in this folder** — it is part of `system/**` and is updated by the core
maintainer. Theme views may only include `quill-footer.ejs` when they need the Quill
assets (see below).

## Files

| File | Rendered by | Purpose |
| --- | --- | --- |
| `quill-editor.ejs` | `system/helper/editor.js` -> global `asLogin(dataReturn)` | Quill widget markup for one post. Contains the `[data-mirrel-editor-widget]` wrapper, a holder with `data-mirrel-editor` + unique random `id`, the initial `post.content` (EJS-escaped), and `mirrel-data-json="{id, table}"` for the CMS REST API. Never included by themes directly: theme controllers just return `asLogin(dataReturn)` and the system replaces `post.content` when `login` is true. |
| `quill-footer.ejs` | Included by theme views (e.g. `themes/view/posts.ejs`, `themes/view/about.ejs`) only when `login` is true | Pinned Quill 2.0.3 CDN assets (`quill.snow.css` and `quill.js`, version + SRI `integrity`) plus `<script src="/admin/js/posts-editor.js">`. Include at the end of `<body>` with `<%- include('./../../system/view/admin/partials/quill-footer') %>`. |

## How it connects

1. `themes/controller/<view>.controller.js` builds `dataReturn` (including `login` and
   `post`) and returns `asLogin(dataReturn)`.
2. `asLogin` (`system/helper/editor.js`) renders `quill-editor.ejs` and replaces
   `post.content` only when `login` is true. Guests keep the original `post.content`.
3. The view renders `<%- post.content %>` (for `themes/view/posts.ejs`) and includes
   `quill-footer.ejs` so `public/admin/js/posts-editor.js` can initialize every
   `[data-mirrel-editor]` holder on the page.

Do not add user-editable theme partials here; theme partials belong in
`themes/view/partials/`. See `AI-AGENT/agent-cms.md`, `AI-AGENT/agent-server.md`,
`AI-AGENT/folder.md` and `AI-AGENT/vendor.md` for the full conventions.
