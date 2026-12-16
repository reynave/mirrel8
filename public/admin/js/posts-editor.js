/**
 * Editor script for themes/view/posts.ejs (multiple editors per page).
 *
 * This script is kept out of the view (not inline) and loaded through
 * <script src="/admin/js/posts-editor.js"></script> after the Quill CDN tags in
 * system/view/admin/partials/quill-footer.ejs. It is safe to load on other pages.
 *
 * Two kinds of editor are supported, both rendered by internal system partials
 * through `asLogin(dataReturn)`:
 * 1. Quill editors for `post.content` (full toolbar): holders matching
 *    `[data-mirrel-editor]`, `.quill-editor`, or `#quill-editor` (see
 *    system/view/admin/partials/quill-editor.ejs). Initial content is read from
 *    the holder's textContent (field value escaped by EJS) before Quill starts.
 * 2. Inline contenteditable widgets for `post.title` and `post.h1`..`post.h6`:
 *    holders matching `[data-mirrel-contenteditable]` (or legacy
 *    `[contenteditable="true"][mirrel-data-json]`) rendered by
 *    system/view/admin/partials/contenteditable.ejs. No Quill instance or simple
 *    toolbar is created for these fields.
 *
 * The `mirrel-data-json` attribute contains `{ id, table, field }` for the
 * global CMS REST API target (`field` defaults to `content`):
 *   GET  /api/v1/cms/:table/:id  -> Load the latest record from the server
 *   PUT  /api/v1/cms/:table/:id  -> Save HTML to the `field` column
 *                                   (body `{ field, content }`)
 *
 * Quill buttons and status are looked up inside each editor's own
 * `[data-mirrel-editor-widget]` wrapper through
 * `[data-quill-action="save|load|reset"]` and `[data-quill-status]`, so multiple
 * editors do not collide. Legacy single-editor views with global ids
 * `#quill-save`, `#quill-load`, `#quill-reset`, `#quill-status`, `#quill-output`
 * remain supported. Inline fields use the `[data-inline-status]` element inside
 * their own `[data-mirrel-contenteditable-widget]` wrapper (with a legacy
 * `.post-field` fallback).
 *
 * Editor HTML uses the same format as the `post.content` column (see cleanHtml
 * in system/helper/sanitize.js). The CMS endpoint accepts the session cookie
 * from /login or the Authorization: Bearer header. Ctrl+S (Cmd+S on macOS)
 * saves the active editor (Quill or inline contenteditable).
 */

(function () {
  'use strict';

  const HOLDER_SELECTOR = '[data-mirrel-editor], .quill-editor, #quill-editor';
  const INLINE_SELECTOR = '[data-mirrel-contenteditable], [contenteditable="true"][mirrel-data-json]';

  // Full toolbar for the only Quill editor (`post.content`, quill-editor.ejs).
  const TOOLBAR_FULL = [
    ['bold', 'italic', 'underline', 'strike'],        // toggled buttons

    [{ 'align': [] }],
    ['blockquote', 'code-block'],
    ['link', 'image', 'video', 'formula'],
    [{ 'list': 'ordered' }, { 'list': 'bullet' }, { 'list': 'check' }],
    [{ 'script': 'sub' }, { 'script': 'super' }],      // superscript/subscript
    [{ 'indent': '-1' }, { 'indent': '+1' }],          // outdent/indent
    [{ 'direction': 'rtl' }],                         // text direction

    [{ 'header': [1, 2, 3, 4, 5, 6, false] }],

    [{ 'color': [] }, { 'background': [] }],          // dropdown with defaults from theme
    [{ 'font': [] }],

    ['clean']                                         // remove formatting button
  ];

  // Editor instances on this page; activeEditor is used for the Ctrl+S shortcut.
  const instances = [];
  const inlineInstances = [];
  let activeEditor = null;

  /** @returns {HTMLElement[]} unique editor holders in document order. */
  function findHolders() {
    const holders = [];
    document.querySelectorAll(HOLDER_SELECTOR).forEach((el) => {
      if (!holders.includes(el)) holders.push(el);
    });
    return holders;
  }

  /** @returns {HTMLElement[]} inline contenteditable fields with CMS metadata. */
  function findInlineFields() {
    return Array.from(document.querySelectorAll(INLINE_SELECTOR));
  }

  const holders = findHolders();
  const inlineFields = findInlineFields();
  if (!holders.length && !inlineFields.length) return;

  /**
   * Find a control belonging to one editor: prefer the selector inside the
   * widget, then fall back to the legacy global id (only when the page has a
   * single editor).
   *
   * @param {HTMLElement|Document} scope
   * @param {string} selector
   * @param {string} fallbackId
   * @returns {HTMLElement|null}
   */
  function findScoped(scope, selector, fallbackId) {
    const scoped = scope.querySelector(selector);
    if (scoped) return scoped;
    if (holders.length === 1) return document.getElementById(fallbackId);
    return null;
  }

  /**
   * Read CMS target metadata from the `mirrel-data-json` attribute.
   * Supports valid JSON as well as the simple literal format
   * `{id: '12',table: 'posts',field: 'title'}` written by the EJS partial.
   * A missing/invalid `field` falls back to `content`.
   *
   * @param {HTMLElement|null} el
   * @returns {{ id: string|number, table: string, field: string }|null}
   */
  function readEditorMeta(el) {
    if (!el) return null;

    const raw = String(el.getAttribute('mirrel-data-json') || '').trim();
    if (!raw) return null;

    const normalizeField = (value) => {
      const field = String(value == null ? '' : value).trim();
      return /^[A-Za-z0-9_]+$/.test(field) ? field : 'content';
    };

    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.table && parsed.id !== undefined && parsed.id !== null && String(parsed.id).trim() !== '') {
        return { id: parsed.id, table: parsed.table, field: normalizeField(parsed.field) };
      }
    } catch (error) {
      // Not valid JSON: continue to the loose parser below.
    }

    const idMatch = raw.match(/\bid\s*:\s*['"]?([^'",}\s]+)['"]?/i);
    const tableMatch = raw.match(/\btable\s*:\s*['"]([^'"]+)['"]/i);
    if (idMatch && tableMatch) {
      const fieldMatch = raw.match(/\bfield\s*:\s*['"]?([^'",}\s]+)['"]?/i);
      return {
        id: idMatch[1],
        table: tableMatch[1],
        field: normalizeField(fieldMatch ? fieldMatch[1] : ''),
      };
    }

    return null;
  }

  /**
   * CMS endpoint URL for one `mirrel-data-json` target.
   *
   * @param {{ id: string|number, table: string, field: string }|null} target
   * @returns {string|null}
   */
  function cmsUrlFor(target) {
    if (!target) return null;
    const table = encodeURIComponent(target.table);
    const id = encodeURIComponent(target.id);
    return `/api/v1/cms/${table}/${id}`;
  }

  /**
   * Column edited by a target (from `mirrel-data-json`; default `content`).
   *
   * @param {{ id: string|number, table: string, field: string }|null} target
   * @returns {string}
   */
  function targetFieldOf(target) {
    return (target && target.field) || 'content';
  }

  /**
   * Call the global CMS REST API. The session cookie is sent automatically
   * (same-origin), so users logged in through /login do not need to paste a
   * JWT manually.
   *
   * @param {{ id: string|number, table: string, field: string }|null} target
   * @param {'GET'|'PUT'} method
   * @param {object} [body]
   * @returns {Promise<object>} JSON payload { success, message, data }
   */
  async function cmsRequest(target, method, body) {
    const url = cmsUrlFor(target);
    if (!url) {
      const label = target
        ? `${target.table || '?'}/${target.id || '?'}.${targetFieldOf(target)}`
        : 'editor';
      throw new Error(`Metadata mirrel-data-json pada ${label} tidak valid.`);
    }

    const options = {
      method,
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    };

    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      throw new Error('Tidak dapat terhubung ke server.');
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch (error) {
      // Response is not JSON (e.g. an error page): fall back to status code.
    }

    if (!response.ok || !payload || payload.success !== true) {
      if (response.status === 401) {
        throw new Error('Silakan login sebagai admin/editor lewat /login terlebih dahulu.');
      }
      if (response.status === 403) {
        throw new Error((payload && payload.message) || 'Role Anda tidak memiliki akses untuk mengubah konten.');
      }
      throw new Error((payload && payload.message) || `Server membalas HTTP ${response.status}.`);
    }

    return payload;
  }

  // Quill 2 UMD from jsDelivr exposes the global `Quill`. Inline fields must
  // still work when the CDN fails, so only Quill holders show the error below.
  const Quill = window.Quill;
  if (!Quill && holders.length) {
    holders.forEach((holder) => {
      const widget = holder.closest('[data-mirrel-editor-widget]');
      const statusEl = findScoped(widget || document, '[data-quill-status]', 'quill-status');
      if (statusEl) statusEl.textContent = 'Quill gagal dimuat: periksa koneksi CDN.';
    });
  }

  /**
   * Initialize one Quill editor together with its own Save/Load/Reset buttons.
   *
   * @param {HTMLElement} holder
   * @returns {{ id: string, holder: HTMLElement, widget: HTMLElement|null, quill: object, save: Function }}
   */
  function initEditor(holder) {
    const widget = holder.closest('[data-mirrel-editor-widget]');
    const scope = widget || document;

    const outputEl = findScoped(scope, '[data-quill-output]', 'quill-output');
    const statusEl = findScoped(scope, '[data-quill-status]', 'quill-status');
    const btnSave = findScoped(scope, '[data-quill-action="save"]', 'quill-save');
    const btnLoad = findScoped(scope, '[data-quill-action="load"]', 'quill-load');
    const btnReset = findScoped(scope, '[data-quill-action="reset"]', 'quill-reset');

    let statusTimer = null;

    /**
     * Short message next to the buttons (safe when the status element is missing).
     *
     * @param {string} message
     * @param {number} [timeout=3000]
     */
    function flash(message, timeout = 3000) {
      if (!statusEl) return;
      statusEl.textContent = message;
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => { statusEl.textContent = ''; }, timeout);
    }

    const cmsTarget = readEditorMeta(holder);

    // post.content is EJS-escaped inside the holder; textContent restores it as
    // the original HTML string. Clear the holder first so Quill starts clean.
    let initialHtml = holder.textContent || '';
    holder.textContent = '';

    const quill = new Quill(holder, {
      theme: 'snow',
      placeholder: String(holder.getAttribute('data-quill-placeholder') || '').trim() || 'Tulis konten post di sini...',
      modules: {
        // post.content always uses the full toolbar (quill-editor.ejs).
        toolbar: TOOLBAR_FULL
      }
    });

    /** Quill semantic HTML -> the format accepted by server cleanHtml(). */
    function currentHtml() {
      return typeof quill.getSemanticHTML === 'function'
        ? quill.getSemanticHTML()
        : quill.root.innerHTML;
    }

    /** Replace the whole editor content with new HTML. */
    function setHtml(html) {
      quill.setContents([]);
      if (html) quill.clipboard.dangerouslyPasteHTML(html);
    }

    /** Show the editor HTML in the <pre> panel (textContent = safe). */
    function renderOutput(html) {
      if (outputEl) outputEl.textContent = html;
    }

    // Image handler: use http/https URLs so the server sanitize-html allows
    // them; base64 data URLs from local uploads are stripped by cleanHtml().
    const toolbar = quill.getModule('toolbar');
    if (toolbar && typeof toolbar.addHandler === 'function') {
      toolbar.addHandler('image', () => {
        const url = window.prompt('URL gambar (https://...)');
        if (!url) return;

        const value = url.trim();
        if (!/^https?:\/\//i.test(value)) {
          flash('URL gambar harus diawali http:// atau https://');
          return;
        }

        const range = quill.getSelection(true);
        const index = range ? range.index : quill.getLength();
        quill.insertEmbed(index, 'image', value, 'user');
        quill.setSelection(index + 1, 0, 'silent');
      });
    }

    if (initialHtml.trim()) {
      quill.clipboard.dangerouslyPasteHTML(initialHtml);
    }

    let changeTimer = null;
    quill.on('text-change', () => {
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => renderOutput(currentHtml()), 300);
    });
    renderOutput(currentHtml());

    /**
     * Disable a button while a request is running and restore its original label.
     *
     * @param {HTMLButtonElement|null} button
     * @param {boolean} busy
     * @param {string} [busyLabel]
     */
    function setBusy(button, busy, busyLabel) {
      if (!button) return;

      if (busy) {
        if (!button.dataset.idleLabel) button.dataset.idleLabel = button.textContent;
        button.textContent = busyLabel || 'Memproses...';
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        return;
      }

      if (button.dataset.idleLabel) {
        button.textContent = button.dataset.idleLabel;
        delete button.dataset.idleLabel;
      }
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }

    let isSaving = false;

    /** Save editor content to the database via PUT /api/v1/cms/:table/:id. */
    async function saveContent() {
      if (isSaving) return;
      isSaving = true;

      const html = currentHtml();
      const field = targetFieldOf(cmsTarget);
      setBusy(btnSave, true, 'Menyimpan...');

      try {
        const payload = await cmsRequest(cmsTarget, 'PUT', { field, content: html });
        const savedHtml = payload && payload.data && typeof payload.data[field] === 'string'
          ? payload.data[field]
          : html;

        // Store the server-sanitized result as the Reset baseline.
        initialHtml = savedHtml;
        if (savedHtml !== html) setHtml(savedHtml);
        renderOutput(savedHtml);
        flash('Konten tersimpan ke server');
      } catch (error) {
        renderOutput(html);
        flash('Gagal simpan: ' + error.message, 5000);
      } finally {
        isSaving = false;
        setBusy(btnSave, false);
      }
    }

    if (btnSave) {
      btnSave.addEventListener('click', saveContent);
    }

    if (btnLoad) {
      btnLoad.addEventListener('click', async () => {
        setBusy(btnLoad, true, 'Memuat...');

        try {
          const payload = await cmsRequest(cmsTarget, 'GET');
          const field = targetFieldOf(cmsTarget);
          const content = payload && payload.data && typeof payload.data[field] === 'string'
            ? payload.data[field]
            : '';

          setHtml(content);
          initialHtml = content;
          renderOutput(currentHtml());
          flash('Konten terbaru dimuat dari server');
        } catch (error) {
          flash('Gagal muat: ' + error.message, 5000);
        } finally {
          setBusy(btnLoad, false);
        }
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', () => {
        if (!window.confirm('Kembalikan editor ke konten terakhir dari server?')) return;

        try {
          setHtml(initialHtml);
          renderOutput(currentHtml());
          flash('Direset ke konten awal');
        } catch (error) {
          flash('Gagal reset: ' + error.message, 5000);
        }
      });
    }

    const instance = { id: holder.id || '', holder, widget, quill, save: saveContent };

    // Remember the last focused/selected editor for the Ctrl+S shortcut.
    const markActive = () => { activeEditor = instance; };
    holder.addEventListener('focusin', markActive);
    quill.on('selection-change', (range) => {
      if (range) markActive();
    });

    return instance;
  }

  /**
   * Initialize one inline `contenteditable` field (title / h1..h6).
   *
   * @param {HTMLElement} el
   * @returns {{ id: string, el: HTMLElement, field: string, target: object|null, save: Function }}
   */
  function initInlineEditor(el) {
    const cmsTarget = readEditorMeta(el);
    const field = targetFieldOf(cmsTarget);
    const widget = el.closest('[data-mirrel-contenteditable-widget]');
    const legacyScope = widget ? null : el.closest('.post-field');
    const statusScope = widget || legacyScope;
    const statusEl = statusScope ? statusScope.querySelector('[data-inline-status]') : null;

    let statusTimer = null;
    let isSaving = false;

    /**
     * Short status message inside the field wrapper (safe when missing).
     *
     * @param {string} message
     * @param {number} [timeout=3000]
     */
    function flash(message, timeout = 3000) {
      if (!statusEl) return;
      statusEl.textContent = message;
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => { statusEl.textContent = ''; }, timeout);
    }

    /** @param {string} state */
    function setSaveState(state) {
      if (state) el.setAttribute('data-save-state', state);
      else el.removeAttribute('data-save-state');
    }

    /** Empty contenteditable often contains only <br>/<p><br></p>; store a clean empty string. */
    function currentHtml() {
      const text = String(el.textContent || '').replace(/\u00a0/g, ' ').trim();
      if (!text) return '';
      return String(el.innerHTML || '').trim();
    }

    /** Save this inline field via PUT /api/v1/cms/:table/:id. */
    async function saveInline() {
      if (isSaving) return;
      if (!cmsTarget) {
        setSaveState('error');
        flash('Gagal simpan: metadata mirrel-data-json tidak valid.', 5000);
        return;
      }

      isSaving = true;
      setSaveState('saving');
      const html = currentHtml();

      try {
        const payload = await cmsRequest(cmsTarget, 'PUT', { field, content: html });
        const savedHtml = payload && payload.data && typeof payload.data[field] === 'string'
          ? payload.data[field]
          : html;

        // Keep the cursor stable when the server returns the same markup; only
        // refresh innerHTML when sanitization changed it.
        if (savedHtml !== html) el.innerHTML = savedHtml;
        setSaveState('saved');
        flash('Tersimpan ke server');
      } catch (error) {
        setSaveState('error');
        flash('Gagal simpan: ' + error.message, 5000);
      } finally {
        isSaving = false;
      }
    }

    const instance = { id: el.id || '', el, field, target: cmsTarget, save: saveInline };

    el.addEventListener('focus', () => { activeEditor = instance; });
    el.addEventListener('input', () => {
      const state = el.getAttribute('data-save-state');
      if (state === 'saved' || state === 'error') setSaveState('');
    });

    return instance;
  }

  // Initialize EVERY editor on the page:
  // - Quill holders (post.content) only when Quill loaded successfully.
  // - Inline contenteditable fields (title + h1..h6) independently of Quill.
  if (Quill) {
    holders.forEach((holder) => {
      instances.push(initEditor(holder));
    });
  }
  inlineFields.forEach((el) => {
    inlineInstances.push(initInlineEditor(el));
  });

  // Ctrl+S (Windows/Linux) or Cmd+S (macOS) saves the active editor and prevents
  // the browser's default "Save Page" dialog. The listener is attached in the
  // capture phase so it runs before Quill's keyboard handlers.
  window.addEventListener('keydown', (event) => {
    const modifier = (event.ctrlKey || event.metaKey) && !event.altKey;
    const isSKey = String(event.key || '').toLowerCase() === 's' || event.code === 'KeyS';

    if (!modifier || !isSKey) return;

    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;

    // Prefer the editor that actually contains the focused element; fall back to
    // the last focused/selected editor for Ctrl+S after clicking elsewhere.
    let target = inlineInstances.find(
      (inst) => inst.el === document.activeElement || inst.el.contains(document.activeElement),
    ) || instances.find(
      (inst) => inst.widget && inst.widget.contains(document.activeElement),
    ) || activeEditor || null;

    if (!target) {
      const allEditors = instances.concat(inlineInstances);
      if (allEditors.length === 1) target = allEditors[0];
    }
    if (target && typeof target.save === 'function') target.save();
  }, true);

  // Handles for debugging / further integration.
  window.mirrelEditors = instances;
  window.mirrelInlineEditors = inlineInstances;
  window.mirrelEditor = instances[0] ? instances[0].quill : null;
  window.mirrelQuill = window.mirrelEditor;
})();



