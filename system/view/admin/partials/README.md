# Internal admin partials (`system/view/admin/partials`)

Internal EJS partials owned by the core system. **Users/theme developers must not edit
or move files in this folder** — it is part of `system/**` and is updated by the core
maintainer. Theme views may only include `quill-footer.ejs` when they need the Quill
assets (see below).

## Files

| File | Rendered by | Purpose |
| --- | --- | --- |
| `quill-editor.ejs` | `system/helper/editor.js` -> global `asLogin(dataReturn)` (`post.content`) | Quill widget markup for one `post` field (full toolbar). Contains the `[data-mirrel-editor-widget]` wrapper, a holder with `data-mirrel-editor`, `data-mirrel-editor-field`, `data-quill-placeholder` (`Tulis content...`), a unique random `id` (`quill-editor-<postId>-<field>-<random>`), the initial field `value` (EJS-escaped), and `mirrel-data-json="{id, table, field}"` for the CMS REST API. Locals: `post`, `field`, `value`. Never included by themes directly: theme controllers just return `asLogin(dataReturn)` and the system replaces `post.content` when `login` is true. |
| `contenteditable.ejs` | `system/helper/editor.js` -> global `asLogin(dataReturn)` (`post.title` + `post.h1`..`post.h6`) | Inline contenteditable widget markup for one `post` field (no Quill/simple toolbar). Contains the `[data-mirrel-contenteditable-widget]` wrapper, a holder with `data-mirrel-contenteditable`, `data-mirrel-editor-field`, `data-placeholder` (`Tulis <field>...`), a unique random `id` (`contenteditable-<postId>-<field>-<random>`), the initial sanitized field `value` (rendered as HTML because the field is edited directly), `mirrel-data-json="{id, table, field}"` and a `[data-inline-status]` status span. Locals: `post`, `field`, `value`. Never included by themes directly: the system replaces `post.title`/`post.h1`..`post.h6` when `login` is true, so the view only prints `<%- post[field] %>`. |
| `quill-footer.ejs` | Included by theme views (e.g. `themes/view/posts.ejs`) only when `login` is true | Pinned Quill 2.0.3 CDN assets (`quill.snow.css` and `quill.js`, version + SRI `integrity`), the widget CSS `<link rel="stylesheet" href="/admin/styles/quill-editor-custom.css">` (styles for both widget partials) and `<script src="/admin/js/posts-editor.js">`. Include at the end of `<body>` with `<%- include('./../../system/view/admin/partials/quill-footer') %>`. The script also saves the inline `contenteditable` widgets (`title` + `h1`..`h6`) with Ctrl+S. |

## How it connects

1. `themes/controller/<view>.controller.js` builds `dataReturn` (including `login` and
   `post`) and returns `asLogin(dataReturn)` - there is no variant option to pass.
2. `asLogin` (`system/helper/editor.js`) replaces every editable field when `login` is true:
   `post.content` with the full-toolbar Quill widget (`quill-editor.ejs`), and
   `post.title` + `post.h1`..`post.h6` with the inline contenteditable widget
   (`contenteditable.ejs`). Guests keep the original sanitized values.
3. The view simply prints the fields (`<%- post.content %>`, `<%- post[field] %>` for the
   heading/title fields), e.g. `themes/view/posts.ejs`; it never writes
   `contenteditable`/`mirrel-data-json` markup itself. It includes `quill-footer.ejs` so
   `public/admin/js/posts-editor.js` initializes every `[data-mirrel-editor]` holder (full
   `TOOLBAR_FULL`, `data-quill-placeholder`) and every `[data-mirrel-contenteditable]` inline
   field; Ctrl+S saves the active field to its own column (`mirrel-data-json` `field`) via
   `PUT /api/v1/cms/posts/:id`.

## Widget CSS

The widget classes used by both partials are styled in
`public/admin/styles/quill-editor-custom.css`: `quill-editor.ejs` (`.editor-widget`,
`.editor-shell`, `.editor-actions`, `.editor-status`, `.editor-output` + Quill Snow overrides)
and `contenteditable.ejs` (`.post-inline-widget`, `.post-inline-editor`,
`.post-inline-status`). `quill-footer.ejs` links that file right after `quill.snow.css`, so
every theme gets the same editor look; theme `public/assets/style.css` does not need to (and
should not) duplicate those rules. Colours/radii come from the theme `:root` variables in
`/assets/style.css` with fallbacks.

Do not add user-editable theme partials here; theme partials belong in
`themes/view/partials/`. See `AI-AGENT/agent-cms.md`, `AI-AGENT/agent-server.md`,
`AI-AGENT/folder.md` and `AI-AGENT/vendor.md` for the full conventions.
