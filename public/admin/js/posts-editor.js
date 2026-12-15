/**
 * Quill editor for themes/view/posts.ejs (supports multiple editors per page).
 *
 * This script is kept out of the view (not inline) and loaded through
 * <script src="/admin/js/posts-editor.js"></script> after the Quill CDN tags in
 * system/view/admin/partials/quill-footer.ejs. The script stops immediately when
 * no editor holder exists (`[data-mirrel-editor]`, `.quill-editor`, or
 * `#quill-editor`), so it is safe to load on other pages.
 *
 * One page may hold many editors (one per post.content). Each holder carries
 * the `data-mirrel-editor` attribute and may use a unique/random id (see
 * system/view/admin/partials/quill-editor.ejs). Initial content is read from
 * the holder's own textContent (post.content escaped by EJS) before Quill is
 * initialized. The holder's `mirrel-data-json` attribute contains `{ id, table }`
 * for the global CMS REST API target:
 *   GET  /api/v1/cms/:table/:id  -> Load the latest content from the server
 *   PUT  /api/v1/cms/:table/:id  -> Save HTML to the `content` column
 *
 * Buttons and status are looked up inside each editor's own
 * `[data-mirrel-editor-widget]` wrapper through
 * `[data-quill-action="save|load|reset"]` and `[data-quill-status]`, so multiple
 * editors do not collide. Legacy single-editor views with global ids
 * `#quill-save`, `#quill-load`, `#quill-reset`, `#quill-status`, `#quill-output`
 * remain supported.
 *
 * Editor HTML (getSemanticHTML) uses the same format as the `post.content`
 * column (see cleanHtml in system/helper/sanitize.js). The CMS endpoint accepts
 * the session cookie from /login or the Authorization: Bearer header.
 * The Save button can also be triggered with Ctrl+S (Cmd+S on macOS) for the
 * active editor.
 */

(function () {
  'use strict';

  const HOLDER_SELECTOR = '[data-mirrel-editor], .quill-editor, #quill-editor';

  // All editor instances on this page; used for the Ctrl+S shortcut.
  const instances = [];
  let activeInstance = null;

  /** @returns {HTMLElement[]} unique editor holders in document order. */
  function findHolders() {
    const holders = [];
    document.querySelectorAll(HOLDER_SELECTOR).forEach((el) => {
      if (!holders.includes(el)) holders.push(el);
    });
    return holders;
  }

  const holders = findHolders();
  if (!holders.length) return;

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
   * `{id: '12',table: 'posts'}` written by the EJS partial.
   *
   * @param {HTMLElement|null} el
   * @returns {{ id: string|number, table: string }|null}
   */
  function readEditorMeta(el) {
    if (!el) return null;

    const raw = String(el.getAttribute('mirrel-data-json') || '').trim();
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.table && parsed.id !== undefined && parsed.id !== null && String(parsed.id).trim() !== '') {
        return { id: parsed.id, table: parsed.table };
      }
    } catch (error) {
      // Not valid JSON: continue to the loose parser below.
    }

    const idMatch = raw.match(/\bid\s*:\s*['"]?([^'",}\s]+)['"]?/i);
    const tableMatch = raw.match(/\btable\s*:\s*['"]([^'"]+)['"]/i);
    if (idMatch && tableMatch) return { id: idMatch[1], table: tableMatch[1] };

    return null;
  }

  // Quill 2 UMD from jsDelivr exposes the global `Quill`.
  const Quill = window.Quill;
  if (!Quill) {
    holders.forEach((holder) => {
      const widget = holder.closest('[data-mirrel-editor-widget]');
      const statusEl = findScoped(widget || document, '[data-quill-status]', 'quill-status');
      if (statusEl) statusEl.textContent = 'Quill gagal dimuat: periksa koneksi CDN.';
    });
    return;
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
      placeholder: 'Tulis konten post di sini...',
      modules: {
        toolbar: [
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
        ]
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

    /** CMS endpoint URL for the record being edited by this editor. */
    function cmsUrl() {
      if (!cmsTarget) return null;
      const table = encodeURIComponent(cmsTarget.table);
      const id = encodeURIComponent(cmsTarget.id);
      return `/api/v1/cms/${table}/${id}`;
    }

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

    /**
     * Call the global CMS REST API. The session cookie is sent automatically
     * (same-origin), so users logged in through /login do not need to paste a
     * JWT manually.
     *
     * @param {'GET'|'PUT'} method
     * @param {object} [body]
     * @returns {Promise<object>} JSON payload { success, message, data }
     */
    async function cmsRequest(method, body) {
      const url = cmsUrl();
      if (!url) {
        const label = holder.id ? `#${holder.id}` : 'editor';
        throw new Error(`Metadata mirrel-data-json pada holder ${label} tidak valid.`);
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

    let isSaving = false;

    /** Save editor content to the database via PUT /api/v1/cms/:table/:id. */
    async function saveContent() {
      if (isSaving) return;
      isSaving = true;

      const html = currentHtml();
      setBusy(btnSave, true, 'Menyimpan...');

      try {
        const payload = await cmsRequest('PUT', { content: html });
        const savedHtml = payload && payload.data && typeof payload.data.content === 'string'
          ? payload.data.content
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
          const payload = await cmsRequest('GET');
          const content = payload && payload.data && typeof payload.data.content === 'string'
            ? payload.data.content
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
    const markActive = () => { activeInstance = instance; };
    holder.addEventListener('focusin', markActive);
    quill.on('selection-change', (range) => {
      if (range) markActive();
    });

    return instance;
  }

  // Initialize EVERY editor holder on the page (there may be more than one).
  holders.forEach((holder) => {
    instances.push(initEditor(holder));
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

    let target = activeInstance;
    if (!target) {
      target = instances.find((inst) => inst.widget && inst.widget.contains(document.activeElement)) || null;
    }
    if (!target && instances.length === 1) target = instances[0];
    if (target) target.save();
  }, true);

  // Handles for debugging / further integration (multiple editors: mirrelEditors).
  window.mirrelEditors = instances;
  window.mirrelEditor = instances[0] ? instances[0].quill : null;
  window.mirrelQuill = window.mirrelEditor;
})();



