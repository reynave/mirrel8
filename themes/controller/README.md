# Theme controllers (`themes/controller`)

Optional server-side functions paired **1:1** with a view: `themes/view/<name>.ejs` ->
`themes/controller/<name>.controller.js`. **Editable** — this is the place for custom
variables and manual database queries without touching `system/`.

The system calls a controller through `applyThemeController()` (`system/helper/theme.js:148`)
right before rendering the view - or before returning `?data=json`.

Locals shapes and the view side are documented in `themes/view/README.md`; read that first.

## Files

| File | View | Notes |
| --- | --- | --- |
| `home.controller.js` | `themes/view/home.ejs` | example of `context.label`, `context.post`, `context.widgets` |
| `pages.controller.js` | `themes/view/pages.ejs` | passes the built-in page locals through |
| `posts.controller.js` | `themes/view/posts.ejs` | ends with `return asLogin(dataReturn);` (see below) |
| `about.controller.js` | `themes/view/about.ejs` | minimal example (returns only `otherData`) |
| `README.md` | — | this file |

## Contract: one exported function per view

```js
module.exports = async function myController(locals, context) {
  const { title } = locals || {};          // built-in locals ("inherited")
  return { title, customVar: 'value' };    // new / overridden keys only
};
```

- **File name must match the view name** (`about.ejs` -> `about.controller.js`, safe name
  `^[a-z0-9][a-z0-9_-]*$`). No file -> the system still renders with built-in locals.
- Export may be `module.exports = fn` or `exports.default = fn`. Anything else -> warning
  `[WEB] themes/controller/<name>.controller.js harus mengekspor function (locals, context).`
- **`locals`** = built-in locals already prepared by `system/controller/web/web.controller.js`.
  The controller inherits them: the return object is merged with `{ ...locals, ...extra }`
  (`system/helper/theme.js:155`), so unreturned built-in keys still reach the view and the
  same key in the return value overrides the built-in value.
- A non-object return (`null`, array, primitive) is ignored (built-in locals stay).
- Runs before **both** `res.render()` and `?data=json`, so `?data=json` shows the merged
  result (built-in + custom keys).
- Outside `NODE_ENV=production` the file is re-`require`d on every request: edits apply
  without restarting the server.

## Where `locals` come from (inheritance)

```text
system/controller/web/web.controller.js
  landing()        -> fallback locals (4 keys)     or renderPage() -> page shape (9 keys)
  pageDetail()     -> renderPage()                 -> page shape (9 keys)
  postList()       -> postViewLocals()             -> post shape (10 keys)
  postDetail()     -> postViewLocals()             -> post shape (10 keys)
  postDetailByPage()-> postViewLocals()            -> post shape (10 keys)
        |
        v  applyThemeController(view, locals, buildThemeContext(req, res))
  themes/controller/<view>.controller.js  (this folder)
        |
        v  { ...locals, ...extra }
  res.render(view, viewLocals)  |  ?data=json -> res.json(viewLocals)
```

| View (`<name>`) | Built-in locals passed to the controller |
| --- | --- |
| `home` | `title`, `databaseError`, `navigation`, `posts` (fallback); when `/` resolves a landing page it is the page shape instead |
| `pages` | `title`, `page`, `theme`, `databaseError`, `navigation`, `posts`, `breadcrumb`, `children`, `pagination` |
| `posts` | `title`, `navigation`, `post`, `posts`, `page`, `related`, `search`, `category`, `pagination`, `login` |
| custom `<name>` | page shape (the view is rendered by `renderPage`) |

## `context` (second argument)

Built by `buildThemeContext(req, res)` (`system/helper/theme.js:173`). Full reference with
per-option details: `AI-AGENT/agent-cms.md` section 4.3.

| API | Notes |
| --- | --- |
| `context.db.query(sql, params)` | mysql2 `pool.query` -> array of rows, `?` binding. Throws when DB is down -> wrap in `try/catch`. |
| `context.label(name, fallback)` | `label.content`; missing row is auto-inserted. Also `.row(name)` -> `{ id, name, content, href }`, `.all()` -> `{ name: content }`. `label.name` max 50 chars. |
| `context.post(key, options)` | one post by URL slug (number = id; `{ by: 'category' }` read-only); missing slug **auto-inserts** a default post. `.all(options)` -> array. |
| `context.widgets(category, options)` | active widgets (`status = 1`) for a category; unknown category **auto-inserts** one default widget. |
| `context.models.label/page/post/user/widget` | ready-made models (see `system/model/*.model.js`). |
| `context.helpers.format/sanitize/slug/pagination/navigation/label/post/widgets/editor` | system helpers (see `system/helper/*.js`). |
| `context.asLogin` | same function as the global `asLogin` (see below). |
| `context.req`, `context.res`, `context.params`, `context.query` | Express access, e.g. `query.page`, `query.search`. |

Auto-insert note: `label(...)`, `post('<slug>')`, and `widgets('<category>')` **write to the
database** when the data does not exist yet. Use short, stable keys; the fallback becomes the
initial content editable later through the `label` / `post` / `widget` tables.

## `asLogin(dataReturn)` — where it comes from

| Step | File / line |
| --- | --- |
| **Definition** | `system/helper/editor.js:93` — `async function asLogin(dataReturn)` |
| **Export** | `system/helper/editor.js` — `module.exports = { EDITOR_FIELDS, CONTENTEDITABLE_FIELDS, renderEditorWidget, renderContentEditableWidget, asLogin }` |
| **Global registration** | `server/server.js:17` (`const { asLogin } = require('./system/helper/editor');`) and `server/server.js:22` (`global.asLogin = asLogin;`) |
| **Why no import is needed** | `global.asLogin` at `server.js:22` makes the bare identifier available in every theme controller, e.g. `themes/controller/posts.controller.js` (`return asLogin(dataReturn);`) |
| **Alternative access** | `context.asLogin` and `context.helpers.editor.asLogin` (`system/helper/theme.js`) |
| **Type declaration** | `system/types/globals.d.ts:14` — `declare function asLogin<T>(dataReturn: T): Promise<T>` |
| **Partial it renders** | `system/view/admin/partials/quill-editor.ejs` for `post.content` (full toolbar) and `system/view/admin/partials/contenteditable.ejs` for `post.title` + `post.h1`..`post.h6` (inline contenteditable); both internal, never edit or include directly. |

Behavior (`system/helper/editor.js`):

```text
asLogin(dataReturn)
  not an object                      -> returned as-is
  login false  OR no post            -> returned as-is (original post fields)
  login true   AND post exists       -> copy { ...dataReturn,
                                            post: { ...post,
                                              content: <quill-editor.ejs markup>,
                                              title: <contenteditable.ejs markup>,
                                              h1..h6: <contenteditable.ejs markup> } }
  partial render fails               -> original dataReturn + warning (never throws)
```

- `dataReturn` must contain the view locals you return, including `login` and `post`
  (`login` is a Boolean; in the `posts` shape it is already provided by `postViewLocals`, and
  `posts.controller.js` falls back to `context.res.locals.login`).
- Every editable field is replaced when login is true (`EDITOR_FIELDS = ['content', 'title',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6']` in `system/helper/editor.js`):
  `post.content` uses the complete Quill toolbar (`quill-editor.ejs`), while `post.title` and
  `post.h1`..`post.h6` use the inline contenteditable widget (`contenteditable.ejs`). The theme
  view only prints `<%- post.content %>` and `<%- post[field] %>` - it must not write
  `contenteditable`/`mirrel-data-json` markup itself. `public/admin/js/posts-editor.js` saves
  the focused inline field with Ctrl+S (no Quill simple toolbar).
- Every editor target carries `mirrel-data-json="{id, table, field}"`; Quill's Save/Load
  buttons and inline Ctrl+S call `PUT/GET /api/v1/cms/posts/:id` (`PUT` body
  `{ field, content }`) so each editor writes to its own column.
- The original `post` object is never mutated.
- Returned `post` fields (widget markup when logged in) are used for both the HTML render and
  `?data=json`.
- The view renders `<%- post.content %>` (Quill widget when logged in) and includes
  `system/view/admin/partials/quill-footer` only when `login` is true - see
  `themes/view/README.md` and `system/view/admin/partials/README.md`.

Typical pattern (`themes/controller/posts.controller.js`):

```js
const dataReturn = { title, post, posts, page, related, search, category,
                     pagination, navigation, login };
return asLogin(dataReturn);   // post.content = Quill; title + h1..h6 = contenteditable widgets
```

## Examples

```js
// Label from the `label` table (auto-inserts 'MIRREL 9' when `site_name` is missing)
const siteName = await context.label('site_name', 'MIRREL 9');

// One post by URL slug + widgets by category (both auto-insert when missing)
const post = await context.post('sample_post');        // slug `sample-post`
const widgets = await context.widgets('categories');   // array of active widgets

// Manual query - wrap in try/catch, DB down throws
let totalPosts = 0;
try {
  const rows = await context.db.query(
    'SELECT COUNT(*) AS total FROM `post` WHERE `status` = 1',
  );
  totalPosts = Number(rows[0] ? rows[0].total : 0);
} catch (error) {
  console.warn(`[THEME] totalPosts failed: ${error.message}`);
}

return { siteName, post, widgets, totalPosts };
```

Global variables from `res.locals` (EJS globals such as `formatDate`, `pageHref`,
`postHref`, `currentPath`, `login`) are **not** injected into controller scope - use
`context.helpers.*`, `context.res.locals`, or `context.req` instead. The only global
function intended for controllers is `asLogin`.

## Rules for this folder

1. **All data work lives here, not in EJS.** Views must not query the database; return every
   value the view needs as a local.
2. **File name = view name** (`themes/view/<name>.ejs` <-> `themes/controller/<name>.controller.js`).
   One controller per view; no new routes or endpoints.
3. **Return a plain object** containing the keys the view uses. Built-in keys you do not
   return still reach the view through the merge; return a key only when you add or override it.
4. **Stay idempotent and safe:** `label(...)`, `post('<slug>')`, `widgets('<category>')`
   create rows when missing; prefer stable keys and always pass `try/catch` around manual SQL.
5. **Do not edit `system/**` or `server.js`.** Need a system helper? Use `context.helpers`,
   `context.models`, or `context.db`.
6. **All code and comments in English** (JSDoc, inline comments, logs). User-facing UI copy
   and database content may stay in Indonesian when the site requires it.
7. **Keep the JSDoc header** (`locals` / `context` summary) updated when the contract changes.

## Related documents

- `themes/view/README.md` — views, locals shapes, `?data=json`, Quill include.
- `AI-AGENT/agent-cms.md` — full custom CMS handbook (section 4.3 = `context` API).
- `AI-AGENT/agent-server.md` — core `system/` handbook (routes, models, helpers, schema).
- `AI-AGENT/folder.md` — folder tree and edit rules.
- `system/helper/theme.js` — `applyThemeController`, `buildThemeContext`, `loadThemeController`.
- `system/helper/editor.js` — `asLogin` / `renderEditorWidget` / `renderContentEditableWidget`.
- `system/view/admin/partials/README.md` — editor partials (`quill-editor.ejs`, `contenteditable.ejs`, `quill-footer.ejs`) and how `asLogin` is wired.

