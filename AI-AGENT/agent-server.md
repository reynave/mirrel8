# AI Agent Handbook - CMS MIRREL 9 (server)

> **Scope:** everything inside `server/`. Read this file before adding, changing, or deleting code.
> These rules describe how the project *already* works; follow them unless the human explicitly
> overrides a rule. When in doubt, inspect the closest existing file and copy its pattern.

---

## 1. What this project is

CMS MIRREL 9 is a starter CMS running as **one Express 5 app** with three entry points:

| Entry point | Base path | Renderer | Purpose |
| --- | --- | --- | --- |
| REST API | `/api/v1` | JSON | Auth (JWT) + page/post CRUD + health check |
| Public website | `/` | EJS (SSR) | Home page, post list/detail, page (navigator) detail |
| Installation wizard | `/install` | EJS (SSR) | Creates the database, admin account, writes `.env` |

An agent working here must keep all three layers consistent, secure, and predictable.

---

## 2. Stack (verified in `package.json` and `node_modules`)

| Concern | Package | Version | Notes |
| --- | --- | --- | --- |
| Runtime | Node.js + **CommonJS** | - | `require()` / `module.exports` only, no ESM, no TypeScript |
| HTTP | `express` | ^5.2.1 | Express 5; this project still wraps handlers with `asyncHandler` |
| Views | `ejs` | ^7.0.2 | `view/` is the only view root (`app.set('views', ...)`) |
| Database | `mysql2/promise` | ^3.22.5 | Connection pool, `dateStrings: true` |
| Auth | `jsonwebtoken` | ^9.0.3 | Bearer token, stateless |
| Passwords | `bcryptjs` | ^3.0.3 | 10 salt rounds |
| Validation | `express-validator` | ^7.3.2 | Rules live in `validation/*.validation.js`, result handled by `middleware/validate.middleware.js` |
| Security | `helmet` ^8.2.0, `cors` ^2.8.6, `sanitize-html` ^2.18.2 | - | CSP forbids inline `<script>` / `<style>` |
| Config | `dotenv` | ^17.4.2 | Loaded by `server.js` and `database/setup.js` |
| Upload | `multer` | ^2.2.0 | Installed but **not wired anywhere yet** (no upload route/controller) |
| Dev | `nodemon` | ^3.1.14 | `npm run dev` |

There is **no automated test suite** and no linter/build step. `npm test` is a placeholder that
exits with code 1. "Done" therefore means: syntax-checked, server booted, endpoints/pages
smoke-tested.

---

## 3. Non-negotiable rules

### 3.1 Layering: router -> controller -> model

```
router/**       HTTP wiring only: paths, middleware order, controller handler
validation/**   express-validator rule sets per resource (list/id/create/update)
controller/**   request/response logic: read req, call model, render or send JSON
model/**        SQL only: parameterized queries, returns plain rows/objects
helper/**       pure utilities: response format, pagination, slug, sanitize, jwt, password, format
middleware/**   cross-cutting concerns: auth, validation result, 404 + error handler
view/**         EJS templates + partials
install/**      fully isolated subsystem (own router, views, CSS, helpers)
```

* A controller must never contain raw SQL; a model must never call `res.*`.
* A router must never contain business logic. It only lists the path, the middleware order, and
  the controller handler; validator chains belong in `validation/*.validation.js`.
* One router file maps to exactly one controller (`page.router.js` -> `pageController` only);
  never call two controllers from the same router file.
* An EJS view must never run SQL or query the database.

### 3.2 Handlers and errors

* Wrap every async controller/handler with `helper/asyncHandler.js`.
* Throw `helper/httpError.js` (`new HttpError(status, message, errors?)`) for expected failures:
  `400` invalid request, `401` missing/invalid token, `403` wrong role, `404` missing resource,
  `409` duplicate, `422` validation.
* Never send a response from two places. Return once and let `middleware/error.middleware.js`
  format failures.
* Do not leak stack traces or raw DB errors to clients. The error middleware already maps
  `ER_DUP_ENTRY` -> 409, DB connection errors -> 503, invalid JSON body -> 400.

### 3.3 Responses

Use `helper/response.js` only:

```js
const { success, created, fail } = require('../../helper/response');

return success(res, data, 'Message');                // 200 { success, message, data }
return success(res, rows, 'List', buildMeta({...})); // 200 + meta
return created(res, post, 'Created');                // 201
return fail(res, 404, 'Not found');                  // 404 { success: false, message }
```

Never call `res.json(...)` directly in a controller. Keep the envelope:
`{ success: true, message, data, meta? }` or `{ success: false, message, errors? }`.

### 3.4 Database access

* Always `db.query(sql, params)` from `model/db.js` with `?` placeholders.
* Never interpolate user input into SQL. Dynamic column names must come from a whitelist
  (see `UPDATE_ALLOWED_FIELDS` in `model/post.model.js`).
* `db.query` uses `pool.query`, not `pool.execute`, so `LIMIT ?` / `OFFSET ?` work. Keep it that way.
* `db.query` returns rows for SELECT and the raw `ResultSetHeader` for INSERT/UPDATE/DELETE
  (that is why models read `result.insertId` / `result.affectedRows`).
* New tables/columns: update `database/schema.sql` first (single source of truth), then
  `database/setup.js` for seed data. Mention the migration step in your summary.

### 3.5 Sanitization and escaping

* Post HTML: `cleanHtml()` before insert/update. Plain text (title, h1-h5, img, search, category):
  `cleanText()`.
* EJS: `<%= %>` for any user data, `<%- %>` only for `include()` and already-sanitized
  `post.content`.
* Never add inline `<script>` / `<style>` and never add CDN `<link>` / `<script>`: helmet CSP in
  `server.js` allows `'self'` only (images may use `data:` / `https:`).

### 3.6 Secrets and files

* Never commit or log secrets. `.env` is git-ignored; use `.env.example` as documentation.
* Do not touch `node_modules/` or hand-edit `package-lock.json`.
* Do not delete `install/installed.lock` unless the task is explicitly "allow reinstall".

### 3.7 Dependencies

* Do not add a package unless it is already in `package.json` or the human approves it.
  Prefer Node built-ins (`path`, `crypto`, `fs/promises`) and existing helpers.

---

## 4. Language and style conventions

* **Code, comments, console logs, and documentation: English.** `server.js` is already fully
  English - keep it that way.
* **User-facing copy: Indonesian** is the current default for API messages
  (`'Post tidak ditemukan'`), EJS pages, and the installer UI. Keep new copy consistent with
  the file you are editing; do not half-translate a single file. A full localization is a
  separate, explicit task.
* Formatting: 2-space indent, single quotes, semicolons, trailing commas in multi-line literals,
  `const` + arrow functions for handlers, JSDoc on exported model/helper functions.
* Log prefixes already in use: `[APP]`, `[DB]`, `[WEB]`, `[ERROR]`, `[SETUP]`. Reuse them.
* File naming: `*.router.js`, `*.controller.js`, `*.model.js`, `*.middleware.js`,
  `*.validation.js`; helpers use camelCase (`asyncHandler.js`, `httpError.js`).
* Controller handler names must describe the action, never Laravel-style placeholders:
  `list` (GET collection), `detail` (GET one), `create` (POST insert), `update` (PUT),
  `remove` (DELETE). Non-CRUD handlers use a real verb/noun: `home` (landing view),
  `check` (health), `login`, `logout`, `profile`. Never use `index`, `show`, `store`, `destroy`.
  The router must call exactly that name (`pageController.create`, not `pageController.store`).

---

## 5. Repository map

| Path | Responsibility | Touch it when... |
| --- | --- | --- |
| `server.js` | Bootstrap: dotenv, helmet, cors, body parsers, static, global view locals, routers, 404/error handlers, DB ping, graceful shutdown | changing global middleware, static config, startup/shutdown behavior |
| `router/index.js` | Mounts `/api/v1` and `/` | adding a whole new route group |
| `router/api/index.js` | Mounts `/health`, `/auth`, `/pages`, `/posts` | adding a new API resource |
| `router/web/index.js` | `/`, `/:pageSlug`, `/:pageSlug/:postSlug`, `/post`, `/post/:slug`, legacy `/p/:url` + `/artikel` redirects, mounts `loadSessionUser`, `loadNavigation`, and `auth.router.js` (before the catch-all) | adding a public page |
| `router/web/auth.router.js` | `GET /login`, `POST /login`, `POST /logout`, `GET /akun` (session guard) | login/logout/session-protected page routes |
| `validation/auth.validation.js` | `loginRules` for the website login form (read via `validationResult` in the web controller, not the 422 middleware) | login form validation |
| `router/api/page.router.js` | The `/pages` routes only (`GET /`, `GET /:id/posts`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`), one line each, no validator chains inline | adding/changing a page route |
| `validation/page.validation.js` | `listRules`, `idRule`, `optionalFieldRules`, `createRules`, `updateRules` for `/pages` | changing page request validation |
| `router/api/post.router.js` | The 5 `/posts` routes only, one line each, no validator chains inline | adding/changing a post route |
| `validation/post.validation.js` | `listRules`, `idRule`, `optionalFieldRules`, `createRules`, `updateRules` for `/posts` | changing post request validation |
| `controller/api/*` | JSON handlers (health, auth, page CRUD + page posts, post CRUD) | API behavior changes |
| `controller/web/*` | SSR handlers (home, post list/detail, page detail, login/logout/account) | page data/locals changes |
| `model/db.js` | Pool + `query`, `testConnection`, `closePool` | connection tuning only |
| `model/user.model.js` | `findByEmail`, `findById`, `create`, `emailExists` | user queries |
| `model/page.model.js` | `findAll`, `findById`, `findBySlug`, `findByUrl`, `findLandingPage`, `findNavigation`, `create`, `update`, `remove`, `urlExists`, `slugExists`, `hasChildren` | page (`pages` table) queries |
| `model/post.model.js` | `findAll`, `findById`, `findBySlug(slug, { pagesId })`, `countByPage`, `create`, `update`, `remove`, `slugExists`; every SELECT joins `pages.slug AS pageSlug` | post (`post` table) queries |
| `middleware/auth.middleware.js` | `authenticate`, `optionalAuthenticate`, `authorize(...roles)` (JWT, API only) | auth rules |
| `middleware/session.middleware.js` | `SESSION_COOKIE_NAME`, `loadSessionUser` (`req.session.user` -> `res.locals.sessionUser`), `requireSessionUser` (redirect to `/login?next=`) | website login/session rules |
| `middleware/navigation.middleware.js` | Loads visible pages (`findNavigation`) into `res.locals.navigationRows` (flat rows) + `res.locals.navigation` (tree); `getNavigationRows(res)` reuses them | menu behaviour |
| `middleware/validate.middleware.js` | express-validator result -> `HttpError(422)` with `{ field, location, message }` | validation envelope |
| `middleware/error.middleware.js` | 404 handler + centralized error mapping (JSON vs EJS) | error mapping |
| `helper/response.js` | `success`, `created`, `fail` | response envelope |
| `helper/pagination.js` | `getPagination(query, opts)`, `buildMeta({ page, limit, total })` | pagination rules |
| `helper/slug.js` | `slugify`, `uniqueSlug(value, isTaken, { fallback = 'post' })` | slug behavior |
| `helper/sanitize.js` | `cleanHtml`, `cleanText` (sanitize-html) | allowed tags/attributes |
| `helper/navigation.js` | `pageHref`, `buildNavigation`, `findBreadcrumb` (reads the `pages` table) | menu/breadcrumb rules |
| `helper/theme.js` | `resolvePageView(theme, viewsDir)`, `DEFAULT_PAGE_VIEW`, `pageViewExists` (`pages.themes` -> view name) | page template resolution |
| `helper/request.js` | `wantsJsonData(req)` -> `true` when the web request has `?data=json` | JSON data mode for page routes + JSON 404/500 |
| `helper/jwt.js` | `signToken`, `verifyToken`, `getExpiresIn` | token payload/expiry |
| `helper/password.js` | `hashPassword`, `verifyPassword` (bcryptjs, 10 rounds) | password policy |
| `helper/format.js` | `formatDate`, `truncate` (used by views) | display formatting |
| `helper/asyncHandler.js` | Promise rejection -> `next(error)` | never change behavior lightly |
| `helper/httpError.js` | `HttpError(statusCode, message, errors)` | new status classes |
| `view/**` | EJS pages + `partials/` (`head`, `navbar`, `footer` only); `view/pages.ejs` (global page template), `view/posts.ejs` (global post template: list + detail), `view/auth/` (login, account) | UI changes |
| `public/assets/style.css` | Styling for the public site | UI changes |
| `database/schema.sql` | DDL for `users_group`, `users`, `pages`, `post`, `label` (no `articles`) | schema changes |
| `database/setup.js` | `npm run db:setup` / `db:reset`: schema + demo users/pages/posts | seed changes |
| `install/**` | Self-contained installation wizard (see section 11) | installer work only |
| `.env` / `.env.example` | Runtime configuration | new env vars (document both) |
| `admin.spa/` | Empty placeholder file (`public/admin.spa/index.html`, 0 bytes); served by the static middleware, contains no app | ignore unless asked |

## 6. Request lifecycle

```
HTTP request
  -> server.js middleware (helmet, cors, json/urlencoded, static, res.locals)
  -> router/api or router/web
       -> express-validator rules (API only)
       -> validate middleware              (422 on failure)
       -> authenticate / optionalAuthenticate / authorize(...roles)   (401 / 403)
       -> (web) loadSessionUser -> requireSessionUser on protected pages (302 /login?next=)
       -> (web POST /login) loginRules -> validationResult -> bcrypt -> req.session.user
       -> controller (wrapped in asyncHandler)
            -> helper (sanitize, slug, pagination, response)
            -> model -> db.query(sql, params) -> MySQL
       -> res.json(...) via response helper  OR  res.render(view, locals)
  -> (no match) notFoundHandler  -> JSON for /api*, EJS error/404 otherwise
  -> (any thrown error) errorHandler -> mapped status + JSON or error/500
```

`res.locals` injected globally in `server.js` for every EJS render:
`currentPath`, `year`, `appName`, `formatDate`, `truncate`, `plainText`, `pageHref`, `postHref`.
The web router adds `sessionUser` (`middleware/session.middleware.js`) and `navigation`
(`middleware/navigation.middleware.js`).
Views rely on these - never render a view outside the app without providing them.

---

## 7. Commands and environment

Run every command from `server/`:

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start with nodemon (auto-restart on file change) |
| `npm start` | Start with plain `node server.js` (no auto-restart) |
| `npm run db:setup` | Create database + tables + demo seed (`node database/setup.js`) |
| `npm run db:reset` | Same script as `db:setup`; it is **not** destructive - existing rows are kept |
| `npm test` | Placeholder, exits 1 - do not use as a quality gate |

Ignored/broken scripts: `npm run seed:dummy` and `npm run seed:leave` point to `scripts/seed-dummy-data.js`
and `scripts/seed-leave-request.js`, but the `scripts/` folder does not exist. Do not rely on them;
either implement the scripts or leave the scripts untouched and say so.

| Variable | Default | Used by |
| --- | --- | --- |
| `PORT` | `3000` | `server.js` |
| `NODE_ENV` | `development` | error stack exposure, `/install` availability |
| `DB_HOST` / `DB_PORT` | `127.0.0.1` / `3306` | `model/db.js`, `database/setup.js`, installer |
| `DB_USER` / `DB_PASSWORD` | `root` / empty | same as above |
| `DB_NAME` | `cms_mirrel9` | same as above |
| `DB_POOL_LIMIT` | `10` | `model/db.js` |
| `JWT_SECRET` | fallback string in `helper/jwt.js` | token signing - **must** be set outside dev |
| `JWT_EXPIRES_IN` | `7d` | token lifetime |
| `SESSION_SECRET` | fallback string in `server.js` | `express-session` signing - **must** be set outside dev |
| `SESSION_COOKIE_NAME` | `mirrel9.sid` | session cookie name (`middleware/session.middleware.js`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@mirrel9.local` / `Admin#12345` | `database/setup.js` seed only |

Demo credentials from `npm run db:setup`: `admin@mirrel9.local / Admin#12345` and
`editor@mirrel9.local / Editor#12345`. If the database was created through `/install`, the admin
email/password are whatever the operator typed in step 2 (see `install/installed.lock`).

## 8. Data model

`schema.sql` is authoritative; `utf8mb4`, InnoDB, `created_at`/`updated_at` auto-managed.

### `users`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INT UNSIGNED AI | PK |
| `name` | VARCHAR(100) | required |
| `email` | VARCHAR(150) | unique (`uq_users_email`) |
| `password` | VARCHAR(255) | bcrypt hash, never returned by models |
| `role` | ENUM('admin','editor','user') | default `user` |
| `created_at`, `updated_at` | DATETIME | defaults/on update |

### `users_group`

Plain group/owner table mirrored from `mirrel9_db.sql`; nothing queries it yet.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INT(11) AI | PK |
| `name` | VARCHAR(250) | required display name |
| `status` | INT(1) | `1` = active |
| `inputDate`, `updateDate` | DATETIME | timestamps |
| `inputBy`, `updateBy` | INT(11) | user id |

### `label`

Tag/category table mirrored from `mirrel9_db.sql`; nothing queries it yet.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INT(11) AI | PK |
| `name` | VARCHAR(250) | required |
| `slug` | VARCHAR(250) | unique |
| `status` | INT(1) | `1` = active |
| `inputDate`, `updateDate` | DATETIME | timestamps |

Notes:
* `dateStrings: true` in the pool means models return date strings like `2026-01-31 08:15:00`;
  `helper/format.js formatDate` converts them for views.
* The retired `articles` table is **gone** from schema and code. Everything that used to be an
  article is now a `post` attached to a `page`, and `/artikel*` URLs 301-redirect to `/post*`.
* Seeding is idempotent by presence: `seedUsers` skips when `users` has rows, `seedPages` skips when
  `pages` has rows, `seedPosts` skips when `post` has rows. Running `db:setup` on an existing
  database will **not** duplicate the demo accounts or demo content.
* `runSchema` creates the database named by `DB_NAME` itself and strips the `CREATE DATABASE` / `USE`
  statements from `schema.sql` before executing it, so the same file still works when imported
  manually and `DB_NAME=cms_mirrel9_test npm run db:setup` can build a throwaway database.
* `syncPagesSchema` runs right after `runSchema` and upgrades older databases: it adds
  `pages.slug`, `pages.href`, `pages.hrefTargetBlank` and the unique index on `pages.slug` when the
  column/index is missing (`CREATE TABLE IF NOT EXISTS` never alters an existing table).

### `pages`

WordPress-style page/menu tree. The live database was imported from `mirrel9_db.sql` (project
root); `database/schema.sql` now creates the same table for fresh installs. Column names use
camelCase, so every identifier is wrapped in backticks in SQL.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INT(11) AI | PK |
| `pagesId` | INT(6) | parent page id, `0` = root |
| `ilock` | TINYINT(4) | `1` = locked: PUT/DELETE return 423, only `{"ilock": 0}` may unlock |
| `landingPage` | TINYINT(4) | `1` = landing/home page flag |
| `status` | INT(1) | `1` = active, `0` = inactive (guests never see `0`) |
| `post` | INT(6) | numeric slot used by the template layer, default `0` |
| `name` | VARCHAR(250) | required display name |
| `slug` | VARCHAR(250) | **UNIQUE** public URL (`/<slug>`), generated from `name` or body `slug`, `-2`, `-3`, ... on collision |
| `url` | VARCHAR(250) | legacy URL segments (`produk/unggulan`), generated from `name`; still served by `/p/<url>`, which 301-redirects to `/<slug>` |
| `themes` | VARCHAR(250) | template/theme name for the page; resolves `view/<themes>.ejs` (`home` -> `view/home.ejs`), empty/`default`/unknown -> `view/pages.ejs` |
| `metadataDescription`, `metadataKeywords`, `metadataImage` | VARCHAR(250) | SEO meta; `metadataImage` has **no DB default**, the model always writes a value |
| `sorting` | INT(3) | menu order, default `999` |
| `href` | VARCHAR(250) | external/custom link |
| `hrefTargetBlank` | TINYINT(4) | open link in a new tab |
| `presence` | INT(1) | `1` = visible in navigation, `0` = hidden |
| `inputDate`, `updateDate` | DATETIME | `inputDate` defaults to now; **`updateDate` has no `ON UPDATE`**, the model sets it explicitly |
| `inputBy`, `updateBy` | INT(11) | user id from the token, never from the body |

Notes:
* `inputBy`/`updateBy`/`metadataImage` are `NOT NULL` without DB defaults, so an INSERT must send
  them (the model sends `''` for `metadataImage` and `req.user.id` for both user columns).
* `page.model.update()` is partial and whitelisted by `UPDATE_ALLOWED_FIELDS` (all insert columns
  plus `updateDate`); unknown body keys are dropped.
* `page.model.findBySlug(slug)` resolves the public page URL (`/<slug>`); `findByUrl(url)` is the
  legacy lookup behind `/p/<url>`; `findLandingPage()` returns the active/visible
  `landingPage = 1` row that `/` renders; `findNavigation()` returns the active/visible rows for
  the menu tree. `pages.slug` collation is `utf8mb4_general_ci`, so lookups are case insensitive.
* `COLUMNS` in `page.model.js` must mirror `database/schema.sql` completely (`presence`, `ilock`,
  dates, and user columns included). Every SELECT is built from it: dropping `presence` makes
  `assertPublicPage` reject every page (404 on `/<slug>`), and dropping `ilock` silently disables
  the 423 lock guards. `database/setup.js` (`syncPagesSchema`) adds `presence`/`ilock` to databases
  created from an older schema, so `npm run db:setup` repairs that drift.
* Tree guards live in the controller (`assertParentValid`): the parent must exist, a page cannot
  be its own parent, and a cycle is rejected (422). Deleting a page that still has children **or**
  still owns posts (`postModel.countByPage`) is refused (409).

### `post`

WordPress-style content/entry table (`mirrel9_db.sql`, mirrored in `database/schema.sql`). Same
camelCase convention, so every identifier is backticked in SQL.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INT(11) AI | PK |
| `usersGroupId` | INT(11) | group/owner slot, default `0` |
| `pagesId` | INT(11) | page the post belongs to, `0` = none; must exist when > 0 (422) |
| `category` | VARCHAR(250) | free-text category, default `''` |
| `slug` | VARCHAR(250) | **UNIQUE**; generated from `slug` or `title`, `-2`, `-3`, ... on collision |
| `title` | VARCHAR(250) | required |
| `h1`-`h5` | MEDIUMTEXT | heading slots, **NOT NULL without default** -> model writes `''` |
| `img` | MEDIUMTEXT | image/teaser slot, **NOT NULL without default** -> model writes `''` |
| `publishedDate` | DATETIME | defaults to now; accepts ISO 8601 or `YYYY-MM-DD HH:MM:SS` |
| `content` | MEDIUMTEXT | body, HTML sanitized with `cleanHtml`, **NOT NULL without default** |
| `sorting` | SMALLINT(6) | order, default `999`, range `0-32767` |
| `status` | TINYINT(4) | `1` = published, `0` = draft (guests never see `0`) |
| `inputDate`, `updateDate` | DATETIME | `inputDate` defaults to now; **`updateDate` has no `ON UPDATE`**, the model sets it explicitly |
| `inputBy`, `updateBy` | INT(11) | user id from the token, never from the body |

Notes:
* `slug` is the only unique key (`UNIQUE KEY slug`); `post.model.slugExists()` +
  `resolveSlug()` run before INSERT/UPDATE so a duplicate never reaches MySQL.
* `post.model.update()` is partial and whitelisted by `UPDATE_ALLOWED_FIELDS` (all insert columns
  plus `updateDate`); unknown body keys are dropped.
* `h1`-`h5`, `img`, `content`, `inputBy`, `updateBy` are `NOT NULL` without DB defaults, so
  `postController.create` always sends a value for them.
* `post.model.findBySlug(slug, filters)` powers `/post/:slug`; `post.model.countByPage(pagesId)`
  backs the page DELETE guard (409).

---

## 9. REST API contract (`/api/v1`)

Auth header for protected routes: `Authorization: Bearer <token>`.

| Method | Path | Access | Behavior / validation |
| --- | --- | --- | --- |
| GET | `/health` | public | App metadata + `database: 'up' \| 'down'`, `uptime`, `timestamp` |
| POST | `/auth/register` | public | `name` 3-100, valid `email` (unique -> 409), `password` >= 8. Role is forced to `user` |
| POST | `/auth/login` | public | Returns `{ token, tokenType: 'Bearer', expiresIn, user }`; 401 on bad credentials |
| GET | `/auth/me` | Bearer | Current profile (`req.user`) |
| POST | `/auth/logout` | Bearer | Stateless; informs the client to drop the token |
| GET | `/pages` | public / optional Bearer | `page` >= 1, `limit` 1-100 (default 10), `search` <= 100, `status`/`presence`/`landingPage` in `0\|1\|all`, `pagesId` >= 0 |
| GET | `/pages/:id` | public / optional Bearer | Numeric `id`; inactive or hidden page is 404 for guests |
| GET | `/pages/:id/posts` | public / optional Bearer | Posts of one page (`post.pagesId = :id`), forces `pagesId` from the path so query filters cannot widen it; `page`/`limit`/`search`/`status`; 404 when the page is inactive/hidden for guests |
| POST | `/pages` | `admin`, `editor` | `name` required (<= 250); optional `slug`, `url`, `pagesId`, `themes`, `metadataDescription`, `metadataKeywords`, `metadataImage`, `sorting` 0-32767, `href`, `hrefTargetBlank`, `ilock`, `landingPage`, `status`, `presence`, `post` |
| PUT | `/pages/:id` | `admin`, `editor` | Partial update; empty body -> 400; locked -> 423 (except `{"ilock": 0}`); missing parent / self parent / cycle -> 422 |
| DELETE | `/pages/:id` | `admin`, `editor` | 404 missing, 423 locked, 409 while the page still has children **or** posts |
| GET | `/posts` | public / optional Bearer | `page` >= 1, `limit` 1-100 (default 10), `search` <= 100, `status` in `0\|1\|all`, `pagesId` / `usersGroupId` >= 0, `category` <= 250 |
| GET | `/posts/:id` | public / optional Bearer | Numeric `id`; a `status = 0` post is 404 for guests |
| POST | `/posts` | `admin`, `editor` | `title` required (<= 250); optional `slug`, `category`, `pagesId`, `usersGroupId`, `h1`-`h5`, `img`, `content`, `publishedDate`, `sorting` 0-32767, `status` |
| PUT | `/posts/:id` | `admin`, `editor` | Partial update; empty body -> 400; missing `pagesId` -> 422; slug re-uniquified excluding itself |
| DELETE | `/posts/:id` | `admin`, `editor` | 404 when missing |

Semantics worth remembering:

* List visibility: guests are always forced to `status = 1` (page: `status = 1 AND presence = 1`).
  Authenticated callers may pass `?status=0`, `?status=1`, or `?status=all` (default for them
  is `all`).
* Limits: body parsers are capped at `1mb`; `limit` is capped at 100 in the API and 24 in views.

Page endpoints (`/pages`, table `pages`):

* Guests are forced to `status = 1 AND presence = 1` (query filters cannot widen it); an inactive
  or hidden page is 404 for them. Authenticated callers see every page by default, and
  `?status=all` / `?presence=all` / `?landingPage=all` mean "no filter".
* Filters: `pagesId` (children of one page), `status`, `presence`, `landingPage` (`0|1|all`),
  `search` (matches `name`, `slug`, or `url`), plus `page`/`limit`. Rows are ordered by
  `sorting ASC, id ASC`.
* `slug` is the page's single-segment public URL (`/<slug>`). It comes from body `slug` or, when
  absent, from `name`: slugified and made unique with `-2`, `-3`, ... (`pages.slug` has a UNIQUE
  index, so duplicate values never reach MySQL). On PUT, omitting `slug` keeps the stored slug
  untouched.
* `url` comes from body `url` or, when absent, from `name`: every `/`-separated segment is
  slugified and the result is made unique with `-2`, `-3`, ... (`tentang-kami`,
  `tentang-kami-2`, `produk/unggulan`). It is legacy: `/p/<url>` 301-redirects to `/<slug>`.
  On PUT, omitting `url` keeps the stored URL untouched.
* `inputBy`/`updateBy` come from the token; `updateDate` is refreshed on every successful PUT.
* `ilock = 1` protects the row: PUT returns 423 unless the request only sends `{"ilock": 0}`
  (unlock), DELETE always returns 423 while locked.
* DELETE returns 409 while other pages still point at it through `pagesId` **or** while
  `post.pagesId` still points at it (`postModel.countByPage`).

Post endpoints (`/posts`, table `post`):

* Guests are forced to `status = 1`; a `status = 0` post is 404 for them. Authenticated callers see
  every post by default, and `?status=all` means "no filter".
* Filters: `pagesId`, `usersGroupId`, `category` (exact match), `search` (matches `title` or
  `slug`), plus `page`/`limit`. Rows are ordered by `sorting ASC, publishedDate DESC, id DESC`.
* `slug` comes from body `slug` or, when absent, from `title`: slugified and made unique with `-2`,
  `-3`, ... On PUT, omitting `slug` keeps the stored slug untouched.
* `pagesId > 0` must reference an existing page (`pageModel.findById`) or the request fails with
  422; `0` means "not attached to a page".
* `content` is sanitized with `cleanHtml`; `h1`-`h5` and `img` (mediumtext) are cleaned with
  `cleanText` and default to `''`.
* `publishedDate` accepts ISO 8601 or `YYYY-MM-DD HH:MM:SS` and is normalized to MySQL DATETIME
  (`dateStrings: true` keeps responses stable); it defaults to "now" on create.
* `inputBy`/`updateBy` come from the token; `updateDate` is refreshed on every successful PUT.

Success envelope:

```json
{ "success": true, "message": "Daftar post", "data": [], "meta": { "page": 1, "limit": 10, "total": 0, "totalPages": 0, "hasPrevPage": false, "hasNextPage": false } }
```

Error envelope:

```json
{ "success": false, "message": "Data yang dikirim tidak valid", "errors": [{ "field": "title", "location": "body", "message": "Judul wajib diisi" }] }
```

Status codes actually produced: `200`, `201` (create/register), `400`, `401`, `403`, `404`, `409`,
`422`, `423` (locked page), `500`, `503` (database unreachable). JSON 404s are returned when
`req.path` starts with `/api`; other unknown paths render `view/error/404.ejs`.

Smoke-test examples (Windows PowerShell / curl):

```bash
curl http://localhost:3000/api/v1/health
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@mirrel9.local\",\"password\":\"Admin#12345\"}"
curl "http://localhost:3000/api/v1/pages?status=all&limit=20" -H "Authorization: Bearer <TOKEN>"
curl "http://localhost:3000/api/v1/pages/1/posts?limit=20"
curl -X POST http://localhost:3000/api/v1/pages \
  -H "Content-Type: application/json" -H "Authorization: Bearer <TOKEN>" \
  -d "{\"name\":\"Tentang Kami\",\"metadataDescription\":\"Profil perusahaan\"}"
curl "http://localhost:3000/api/v1/posts?status=all&category=berita&limit=20" -H "Authorization: Bearer <TOKEN>"
curl -X POST http://localhost:3000/api/v1/posts \
  -H "Content-Type: application/json" -H "Authorization: Bearer <TOKEN>" \
  -d "{\"title\":\"Rilis Versi 9\",\"category\":\"berita\",\"pagesId\":1,\"content\":\"<p>Isi post</p>\"}"
```

---

## 10. Website (EJS) contract

| Method | URL | View | Controller | Locals |
| --- | --- | --- | --- | --- |
| GET | `/` | `view/<pages.themes>.ejs` (default `view/pages.ejs`; fallback `view/home.ejs`; `?data=json` -> JSON) | `controller/web/home.controller.js` (`home`) -> `pageController.renderPage` | `title`, `page` (`landingPage = 1`), `theme`, `databaseError` (`null`), `navigation` (menu tree), `posts` (posts of that page), `breadcrumb`, `children`, `pagination`; fallback: `title`, `databaseError`, `navigation`, `posts` (3 latest) |
| GET | `/:pageSlug` | `view/<pages.themes>.ejs` (default `view/pages.ejs`; `?data=json` -> JSON) | `controller/web/page.controller.js` (`detail`) | `title`, `page` (`pages.slug`), `theme`, `databaseError` (`null`), `navigation` (menu tree), `posts` (posts of that page), `breadcrumb`, `children`, `pagination` |
| GET | `/:pageSlug/:postSlug` | `view/posts.ejs` | `controller/web/post.controller.js` (`detailByPage`) | one shape via `postViewLocals` (note below): `title`, `navigation`, `post` (published, `pagesId` must match the page), `page`, `related`, `posts` (`[]`), `search`/`category` (`''`), `pagination` (`null`) |
| GET | `/post` | `view/posts.ejs` | `controller/web/post.controller.js` (`list`) | same shape: `title`, `navigation`, `posts`, `search`, `category`, `pagination` (meta), `post` (`null`), `page` (`null`), `related` (`[]`) |
| GET | `/post/:slug` | `view/posts.ejs` | same (`detail`) | same shape: `title`, `navigation`, `post` (published only), `page` (parent page or `null`), `related`, `posts` (`[]`), `search`/`category` (`''`), `pagination` (`null`) |
| GET | `/p/<url>` | - | `controller/web/page.controller.js` (`legacy`) | 301 to `pageHref(page)` (`/<slug>`); 404 when nothing matches |
| GET | `/artikel`, `/artikel/:slug` | - | inline `res.redirect(301)` in `router/web/index.js` | legacy article URLs -> `/post`, `/post/:slug` |
| GET | `/login` | `view/auth/login.ejs` | `controller/web/auth.controller.js` (`form`) | `title`, `errors`, `values`, `nextTarget`, `alert`, `navigation`, `sessionUser` |
| POST | `/login` | same view on failure (`401`/`422`/`503`) | same (`login`) | validates `email`/`password`, writes `req.session.user` and redirects to `nextTarget` or `/akun` |
| POST | `/logout` | - | same (`logout`) | `req.session.destroy()` + `clearCookie`, redirect `/login?logout=1` |
| GET | `/akun` | `view/auth/account.ejs` | same (`account`) with `requireSessionUser` | `title`, `sessionUser`, `sessionId` (8 chars), `navigation`; guests get `302 /login?next=%2Fakun` |
| any | 404 | `view/error/404.ejs` | `notFoundHandler` | `title`, `url` |
| any | 500 | `view/error/500.ejs` | `errorHandler` | `title`, `url`, `statusCode`, `message`, `stack` (dev only) |

View rules:

* **One locals shape for `view/posts.ejs`**: the three routes (`/post`, `/post/:slug`,
  `/:pageSlug/:postSlug`) all render through `postViewLocals(res, data)` in
  `controller/web/post.controller.js`, which always sends `title`, `navigation`, `post`
  (`null` in list mode), `posts` (`[]` in detail mode), `page` (parent page or `null`),
  `related` (`[]` in list mode), `search`, `category` and `pagination` (`null` in detail mode).
  The template reads those keys directly (`post`, `posts`, `page`, `related`, `search`,
  `category`, `pagination`) — do not re-add `typeof` guards or alias copies such as
  `postDetail`/`postList`; extend `postViewLocals` instead.
* Global locals come from `server.js`: `currentPath`, `year`, `appName`, `formatDate`,
  `truncate`, `plainText`, `pageHref`, `postHref`. `navbar.ejs` reads `currentPath`;
  `footer.ejs` reads `year`; the post card markup is written **inline** in `pages.ejs`,
  `posts.ejs` and `home.ejs` (no `post-card` partial) and needs `formatDate`, `truncate`,
  `plainText`, and `postHref` (canonical `/<pageSlug>/<postSlug>` link).
* `middleware/navigation.middleware.js` runs before every web route, loads the `pages` menu once
  per request and exposes `res.locals.navigation` (`helper/navigation.js buildNavigation`) plus the
  flat rows in `res.locals.navigationRows`. `getNavigationRows(res)` hands those rows to a
  controller, so a page request never queries `pages` twice; a DB failure logs a warning and
  renders an empty menu instead of breaking the page.
* Include paths are **relative to the file doing the include**:
  * `view/home.ejs`, `view/pages.ejs`, `view/posts.ejs` -> `include('partials/head')`
  * `view/auth/*.ejs` -> `include('../partials/head')`
  * `view/error/*.ejs` -> `include('../partials/head')`
* Page views are resolved from `pages.themes` by `helper/theme.js`
  (`resolvePageView(theme, viewsDir)`): `home` -> `view/home.ejs`, any other safe name ->
  `view/<name>.ejs`, empty/`default` or a name without a file -> `view/pages.ejs` (default page
  template). Names are trimmed/lowercased and limited to `[a-z0-9_-]`, so a theme can never point
  outside `view/`; unknown themes log a one-time warning and fall back to `pages`.
* `pageController.renderPage` builds **one** locals object with every DB value and both the EJS
  template and the JSON response read from it: `title`, `page`, `theme`, `databaseError`,
  `navigation`, `posts`, `breadcrumb`, `children`, `pagination`. Do not fetch page/nav data again
  inside a view or controller: reuse that object (`res.locals.navigationRows` is the only cache).
* `?data=json` (checked by `helper/request.js wantsJsonData`) switches `/` and `/:pageSlug` to
  data mode: `pageController.renderPage` returns `res.json(locals)` - the same object the view
  receives (`title`, `page`, `theme`, `databaseError`, `navigation`, `posts`, `breadcrumb`,
  `children`, `pagination`) - instead of rendering EJS. Page pagination still applies
  (`?data=json&page=2`), and `error.middleware.js` answers 404/500 with JSON for those requests.
* Shared partials are deliberately **only three**: `partials/head.ejs` (meta + `/assets/style.css`),
  `partials/navbar.ejs` (brand, `navigation` menu, Post/API/login links) and
  `partials/footer.ejs`. The menu tree is flattened inside `navbar.ejs`
  (`flattenNav` -> `nav-level-N` links), so there is no recursive `nav-items` partial.
  Everything else (post card, breadcrumb, sub-page list, pagination) is written inline in the
  view that needs it; do not add a new partial for one-off markup.
* Public pages must stay usable when MySQL is down: the home controller catches DB errors and
  renders with `databaseError` instead of throwing.
* Public lookups: pages by `slug` (`pageModel.findBySlug`, with `findByUrl` as the legacy
  fallback), posts by `:slug` (`postModel.findBySlug`); `/:pageSlug/:postSlug` passes
  `{ pagesId }` so a post of another page is 404. Guests never see `status = 0` posts or inactive /
  hidden pages. Route order matters: `/post`, `/artikel`, `/p/*`, `/login`, `/logout`, `/akun` are
  registered before the `/:pageSlug` catch-all, so those slugs are reserved.
* `navbar.ejs` renders `sessionUser` (set by `loadSessionUser`): a **Masuk** link for guests, or
  the user name + a `POST /logout` form when logged in. Views must not assume it is defined
  (`error/404` renders outside the web router); use `typeof sessionUser !== 'undefined'`.
* Website auth is session-based, API auth is JWT-based: `req.session.user = { id, name, email,
  role, loginAt }` (never the password hash), the session id is regenerated on login, and the
  `next` query/body value is limited to internal paths (no `//host`). Protect a page by adding
  `requireSessionUser` to its route. The default store is `MemoryStore`, so sessions die on restart.
* No inline JS/CSS (CSP). Static assets live in `public/` and are served from `/`.

## 11. Installation wizard (`/install`) - isolated subsystem

Everything lives in `install/`; never spread installer code into `controller/`, `view/`, or
`router/`. `server.js` only mounts it: `app.use('/install', require('./install'))`.

| Route | Purpose |
| --- | --- |
| `GET /install` | Gate: redirects to step 1, shows `locked.ejs` when `installed.lock` exists |
| `GET/POST /install/database` | Step 1: test connection (`action=test`) or create DB + run `schema.sql` |
| `GET/POST /install/admin` | Step 2: upsert admin (bcrypt), optional editor + 3 demo pages + 4 demo posts (`install/lib/demo-content.js`) |
| `GET /install/selesai` | Step 3: summary (counts users/pages/posts via `inspectInstall`); `.env` and lock file are written during step 2 POST |
| `GET /install/install.css` | Installer stylesheet (separate from `public/assets`) |

Guard rails to preserve:

* `NODE_ENV=production` disables the wizard entirely (`disabled.ejs`).
* `install/installed.lock` locks it after a successful run. Re-run only via `/install?force=1`
  (schema re-runs; existing data is not deleted). The lock is git-ignored but **present** in this
  working copy, so `/install` currently shows the locked page.
* CSRF: hidden `_csrf` compared with `crypto.timingSafeEqual`; sessions are in-memory with a
  30-minute TTL (`install/lib/store.js`), so a restart clears sessions.
* `Cache-Control: no-store` on all wizard responses.
* Database name is validated against `^[A-Za-z0-9_]{1,64}$` before being used in SQL identifiers.
* Step 2 writes `.env` (preserving unknown keys) and generates a new `JWT_SECRET` and
  `SESSION_SECRET`. **The server must be restarted** after installation for the new `.env` to apply.

---

## 12. Recipes

### 12.1 Add a new API resource (example: `categories`)

1. `database/schema.sql`: add the table (InnoDB, utf8mb4, explicit keys). Optionally seed it in
   `database/setup.js`.
2. `model/category.model.js`: mirror `post.model.js` style - `const db = require('./db')`,
   exported async functions, `db.query` with `?` placeholders, whitelist for partial updates.
3. `controller/api/category.controller.js`: `asyncHandler`, `HttpError`, `cleanText`,
   `getPagination`/`buildMeta`, `success`/`created`. Never write SQL here.
4. `validation/category.validation.js` for the rule chains, then `router/api/category.router.js`
   with `validate` + `authenticate` + `authorize('admin')` where needed.
5. `router/api/index.js`: `router.use('/categories', categoryRouter);`
6. Document it in `README.md` (endpoint table) and in this file (section 9).

### 12.2 Add a public page

1. `controller/web/<name>.controller.js` -> `res.render('<folder>/<view>', { title, ...data })`.
2. `router/web/index.js` -> register the GET route (keep specific paths before catch-alls: `/post`,
   `/artikel`, and the `/p/<url>` regex are registered before `/:pageSlug` and
   `/:pageSlug/:postSlug`).
3. `view/<name>.ejs` -> copy the structure of `view/pages.ejs` or `view/posts.ejs`, reuse
   `partials/head`, `partials/navbar`, `partials/footer`.
4. Layout per page is data too: set `pages.themes` to the view file name (`home` ->
   `view/home.ejs`); an empty or unknown name falls back to `view/pages.ejs` via
   `helper/theme.js` (`resolvePageView`). `pageController.renderPage` passes one locals object:
   `title`, `page`, `theme`, `databaseError` (`null`), `navigation`, `posts`, `breadcrumb`,
   `children`, `pagination`. Views must read those keys instead of querying the DB again.
5. Menu entries are **data**, not code: create a row in `pages` (`status=1`, `presence=1`) instead
   of editing `partials/navbar.ejs`; `loadNavigation` picks it up automatically and `renderPage`
   forwards it as the `navigation` local.
6. Add styles to `public/assets/style.css` (no inline styles).

### 12.3 Add a column to `post`

1. Update `database/schema.sql`.
2. Add a one-off `ALTER TABLE` note in your summary (there is no migration runner).
3. Add the column to `COLUMNS`/`SELECT_FIELDS` (if it should be returned) and to
   `UPDATE_ALLOWED_FIELDS` (if it is updatable) in `model/post.model.js`; extend `create()`.
4. Validate it in `validation/post.validation.js`, normalize it in
   `controller/api/post.controller.js` (sanitize text/HTML), and render it in the EJS views.
5. Run `npm run db:setup` or apply the `ALTER TABLE` manually, then smoke-test create + update.

### 12.4 Add a helper

* Put it in `helper/<name>.js`, pure functions only, JSDoc + `module.exports` object.
* No side effects, no `req`/`res`, no DB access.

### 12.5 Change validation/error messages

* Validation rules live in `validation/<resource>.validation.js`; messages are the second argument
  of `.withMessage()`. Routers only mount those chains.
* Keep the language consistent with neighbouring messages in the same file.

---

## 13. Verification workflow (no test suite)

Never report "done" without running at least steps 1-3.

```powershell
# 1. Syntax check every file you touched
cd c:\nodejs\mirrel9\server
node --check server.js
node --check controller\web\page.controller.js

# 2. Boot on an isolated port so you do not disturb a running dev server
$env:PORT='3999'; $p = Start-Process node -ArgumentList 'server.js' -PassThru -WindowStyle Hidden; Start-Sleep -Seconds 4

# 3. Smoke-test API + pages
Invoke-WebRequest http://localhost:3999/api/v1/health -UseBasicParsing | Select-Object -ExpandProperty Content
Invoke-WebRequest http://localhost:3999/ -UseBasicParsing | Select-Object StatusCode
Invoke-WebRequest http://localhost:3999/berita -UseBasicParsing | Select-Object StatusCode
Invoke-WebRequest http://localhost:3999/tentang-kami -UseBasicParsing | Select-Object StatusCode
Invoke-WebRequest 'http://localhost:3999/?data=json' -UseBasicParsing | Select-Object StatusCode   # expect 200, Content-Type application/json
(Invoke-WebRequest 'http://localhost:3999/berita?data=json' -UseBasicParsing).Headers['Content-Type']   # application/json; charset=utf-8
Invoke-WebRequest http://localhost:3999/berita/panduan-cepat-rest-api-dengan-jwt -UseBasicParsing | Select-Object StatusCode
Invoke-WebRequest http://localhost:3999/post -UseBasicParsing | Select-Object StatusCode
Invoke-WebRequest http://localhost:3999/p/berita -UseBasicParsing | Select-Object StatusCode   # expect 301 -> /berita
Invoke-WebRequest http://localhost:3999/artikel -UseBasicParsing | Select-Object StatusCode   # expect 301 -> /post
try { Invoke-WebRequest http://localhost:3999/tidak-ada -UseBasicParsing | Out-Null } catch { "404 check: $($_.Exception.Response.StatusCode.value__)" }   # expect 404
try { Invoke-WebRequest http://localhost:3999/tentang-kami/panduan-cepat-rest-api-dengan-jwt -UseBasicParsing | Out-Null } catch { "cross-page post check: $($_.Exception.Response.StatusCode.value__)" }   # expect 404

# 4. Login website (session): guest -> form, login -> /akun, logout -> session hilang
Invoke-WebRequest http://localhost:3999/login -UseBasicParsing | Select-Object StatusCode            # 200
try { Invoke-WebRequest http://localhost:3999/akun -UseBasicParsing | Out-Null } catch { "guest /akun: $($_.Exception.Response.StatusCode.value__)" }   # 302
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-WebRequest http://localhost:3999/login -Method Post -WebSession $s -UseBasicParsing -Body @{ email='admin@mirrel9.local'; password='Admin#12345' } | Select-Object StatusCode   # 200 (mengikuti redirect ke /akun)
(Invoke-WebRequest http://localhost:3999/akun -WebSession $s -UseBasicParsing).Content -match 'Akun Saya'                 # True
Invoke-WebRequest http://localhost:3999/logout -Method Post -WebSession $s -UseBasicParsing | Out-Null
try { Invoke-WebRequest http://localhost:3999/akun -WebSession $s -UseBasicParsing | Out-Null } catch { "after logout /akun: $($_.Exception.Response.StatusCode.value__)" }   # 302

# 5. Stop the temporary server
Stop-Process -Id $p.Id -Force; Remove-Item Env:PORT
```

Additional checks when relevant:

* Authenticated flows: login, then call `GET /auth/me`, `GET /pages/1/posts` and one write endpoint
  with the token.
* Relation guards: `DELETE /api/v1/pages/<id>` must answer `409` while the page still owns posts.
* Seeded relation: `SELECT id, pagesId, slug FROM post` after `npm run db:setup` must show real page
  ids (1-3 on a fresh database), never `0`. A `pagesId` of `0` means `seedPages` returned an empty
  `url -> id` map (typically a dropped `const [result]` on the `pages` INSERT).
* Database not ready: the app must still boot (warn only), `/` must render `databaseError`, and the
  navigation menu must render empty instead of crashing.
* HTML output: confirm the page contains expected markers (e.g. `<title>`, `site-footer`) rather
  than only checking the status code.
* Do not leave background servers running; state clearly what you started and stopped.

---

## 14. Security checklist (copy into every review)

- [ ] No SQL string concatenation with user input; only `?` placeholders / whitelisted identifiers.
- [ ] No `password` field in any response or view (`userModel` already excludes it; `login` strips it).
- [ ] Post HTML goes through `cleanHtml`; plain text through `cleanText`.
- [ ] EJS output uses `<%= %>` unless content is sanitized/trusted (`post.content`, includes).
- [ ] Auth rules unchanged on protected routes: `authenticate` + `authorize('admin','editor')`.
- [ ] Unpublished posts (`status = 0`) and inactive/hidden pages stay invisible to guests (API and web).
- [ ] No secrets in code, logs, commits, or docs. `.env` stays git-ignored.
- [ ] No inline scripts/styles or external CDNs (helmet CSP would break them).
- [ ] Body size limits (`1mb`) and pagination caps preserved.
- [ ] Errors returned to clients contain no stack traces in production (`NODE_ENV`).

## 15. Known pitfalls and troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Failed to lookup view "home"` / `ENOENT` after restructuring | View moved or `res.render` path stale; a long-running `node` process keeps a cached view | Match the real file path under `view/`, then restart the process |
| `Could not find the include file ...` | include path must be relative to the including file (`partials/...` from `view/`, `../partials/...` from `view/auth/` or `view/error/`) | Adjust the path, not the views root |
| Page still renders `view/pages.ejs` although `pages.themes` is set | theme file `view/<themes>.ejs` is missing, the name has characters outside `[a-z0-9_-]`, or the running `node` process predates the change | create the view file with a safe name and restart the process; unknown themes only log `[WEB] Tema "..." tidak ditemukan` once and fall back to `pages` |
| `?data=json` still returns HTML | the running `node` process predates `helper/request.js`, or the query value is not exactly `json` | restart the process and call `/?data=json` (case-insensitive) |
| `currentPath is not defined` / `year is not defined` | rendering a view without the global locals from `server.js` | render through the app, or pass the locals explicitly |
| `Incorrect arguments to mysqld_stmt_execute` with `LIMIT ?` | someone switched to `pool.execute` | use `pool.query` (already the case in `model/db.js`) |
| API returns 503 for everything | MySQL not running / wrong `.env` credentials | start MySQL or run `npm run db:setup`; check `DB_*` values |
| `/install` shows "installation finished" | `install/installed.lock` exists (it does in this copy) | expected; use `/install?force=1` only when a reinstall is intended |
| `Port 3000 is already in use` | another instance (nodemon/plain node) is running | stop it or start with `PORT=3999` |
| `npm test` fails immediately | placeholder script | ignore; verify manually as in section 13 |
| `npm run seed:dummy` fails | `scripts/` folder does not exist | implement the script first, or do not use it |
| Empty post list but no error | no `status = 1` rows yet | create a published post via API or run `npm run db:setup` |
| Unpublished post 404 although it exists | guest request or web route | expected; authenticate / set `status = 1` |
| `/p/<url>` always 404 | `pages.url` differs from the requested path, or the page is `status = 0` / `presence = 0` | `/p/<url>` now 301-redirects to `/<slug>`; check `SELECT id,slug,url,status,presence FROM pages` and open `/<slug>` |
| `/<slug>` 404 although the row exists | the page is `status = 0` or `presence = 0`, or the slug is NULL | set `status = 1`, `presence = 1`, and fill `pages.slug` (`npm run db:setup` adds the column/index) |
| A page's slug never resolves | slug collides with a reserved route (`post`, `artikel`, `p`, `login`, `logout`, `akun`, `install`, `api`, `assets`) | choose another slug; reserved paths are matched by earlier routes |
| `POST /login` always `401` with the demo credentials | the database was seeded with other `ADMIN_EMAIL` / `ADMIN_PASSWORD` values, or the user row was changed | `SELECT id,email,role FROM users`; re-seed (`npm run db:setup`) or update the password through the API |
| Logged in, but the next request is a guest again | cookie not sent: `NODE_ENV=production` sets `secure: true` while testing over plain HTTP, or the browser blocks the cookie | test over `http://` with `NODE_ENV` unset, or serve HTTPS in production |
| Session disappears after a restart | default `MemoryStore` is in-process only | expected in development; use a persistent store (e.g. `express-mysql-session`) for production |
| `/login` renders the 404 page or a page slug | auth router not mounted before the `/:pageSlug` catch-all | keep `router.use('/', authRouter)` above `router.get('/:pageSlug', ...)` in `router/web/index.js` |
| `sessionUser is not defined` in a view | view rendered outside the web router (e.g. an error page) | guard with `typeof sessionUser !== 'undefined'` as `partials/navbar.ejs` does |
| `Unknown column 'p.slug' in 'field list'` | older database without `pages.slug` | run `npm run db:setup` (it runs `syncPagesSchema`) or `ALTER TABLE pages ADD COLUMN slug VARCHAR(250) NULL, ADD UNIQUE INDEX uq_pages_slug (slug)` |
| `DELETE /pages/:id` answers 409 | the page still has child pages or posts (`post.pagesId`) | move/delete the children or posts first |
| UTF-8 characters look broken in SQL output | DB/table charset mismatch | keep `utf8mb4` / `utf8mb4_general_ci` as in `schema.sql` |

## 16. Definition of done (what your final message must contain)

1. **What changed** - short bullet list per file (path + reason).
2. **Verification evidence** - commands you ran and their results (status codes, JSON snippets,
   rendered markers). Mention the port used and that the process was stopped.
3. **Risks / follow-ups** - migrations, restarts, seed data, `.env` changes, or anything you could
   not test (for example: no MySQL available).
4. **No hidden work** - never claim you ran something you did not. If a step was impossible,
   say why.

## 17. Quick reference

```text
Add API feature : schema -> model -> controller/api -> validation -> router/api -> router/api/index -> docs
Add web page    : controller/web -> router/web -> view + partials -> public/assets
Menu entry      : insert a `pages` row (status=1, presence=1) -> navigation loads automatically
Auth            : authenticate / optionalAuthenticate / authorize('admin','editor')
Errors          : throw new HttpError(status, message[, errors]) inside asyncHandler
Respond         : success(res, data, msg[, meta]) | created(res, data, msg) | fail(res, code, msg[, errors])
Paginate        : getPagination(req.query, { defaultLimit, maxLimit }) + buildMeta({ page, limit, total })
Text safety     : cleanText(value) for text, cleanHtml(value) for post HTML
Slug            : uniqueSlug(rawSlug || title, (candidate) => postModel.slugExists(candidate, id))
Relation        : post.pagesId -> pages.id (validate the page, force the filter from the path)
Run             : npm run dev | npm start | npm run db:setup
Check           : node --check <file> && boot on an isolated PORT && smoke-test pages/endpoints
```
