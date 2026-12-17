# System public assets (`system/public`)

Static assets owned by the core system that are served at `/system/...` only
when the website login session is active (`req.session.user`). Guests get `404`,
except `styles/drag-and-drop.css` which is public (linked from
`themes/view/partials/head.ejs` so guest widget cards stay styled).
`server.js` serves this folder with `maxAge: 0` so changes are picked up after
revalidation.

- `js/cms-editor.js` - admin/editor-only CMS script (loaded via `cms-footer.ejs` when logged in); initializes the editor widgets for both post and widget rows
  (`content` Quill and inline `contenteditable` for `title` + `h1`..`h6`), including
  Ctrl+S save to `PUT /api/v1/cms/:table/:id` (`posts` or `widgets`) and clipboard image
  paste uploads to `POST /api/v1/uploads/clipboard` (multipart fields `image`,
  `tableName`, `tableField`, `tableId`; files stored in `public/upload/clipboard/`
  and one row inserted into the `clipboard` table, see its `README.md`). It also
  initializes widget drag & drop ordering on `[data-mirrel-widget-grid]` with
  Packery + Draggabilly (`.mirrel9-cms-widget-grid-item` +
  `.mirrel9-cms-widget-drag-handle`, `data-mirrel-widget-id`);
  reordering is client-only for now (`window.mirrelWidgetOrder`, console log,
  `mirrel:widget-order-change` event), server persistence is not implemented yet.
- `styles/quill-editor-custom.css` - styles for both internal widget partials
  (`quill-editor.ejs` and `contenteditable.ejs`).
- `styles/drag-and-drop.css` - scoped styles for the widget grid in
  `themes/view/pages.ejs` (`.mirrel9-cms-widget-grid-scope`,
  `.mirrel9-cms-widget-grid`, `.mirrel9-cms-widget-grid-item`,
  `.mirrel9-cms-widget-card`, `.mirrel9-cms-widget-drag-handle`,
  `.mirrel9-cms-widget-editors`, `.mirrel9-cms-widget-grid-status`,
  `.packery-drop-placeholder` and dragging states). Publicly served and linked from
  `themes/view/partials/head.ejs` for all visitors; all classes are prefixed
  `mirrel9-` so they do not collide with Bootstrap or ThemeForest classes.

Loaded by `system/view/admin/partials/cms-footer.ejs`, which theme views
include only when `login` is true. Do not edit or move files in this folder;
see `system/view/admin/partials/README.md`.

