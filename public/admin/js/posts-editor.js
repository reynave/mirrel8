/**
 * Editor Quill untuk themes/view/posts.ejs.
 *
 * Script ini dipisah dari view (bukan inline) dan dimuat lewat
 * <script src="/admin/js/posts-editor.js"></script> setelah CDN Quill di
 * public/admin/js/footer.ejs. Script langsung berhenti bila holder
 * `#quill-editor` tidak ada, jadi aman dimuat di halaman lain.
 *
 * Isi awal dibaca dari textContent #quill-editor sendiri (post.content yang
 * sudah di-escape EJS) sebelum Quill diinisialisasi. Atribut
 * `mirrel-data-json` pada holder berisi `{ id, table }` untuk target REST API
 * CMS global:
 *   GET  /api/v1/cms/:table/:id  -> Muat konten terbaru dari server
 *   PUT  /api/v1/cms/:table/:id  -> Simpan HTML ke kolom `content`
 *
 * HTML hasil editor (getSemanticHTML) adalah format yang sama dengan kolom
 * `post.content` (lihat cleanHtml di system/helper/sanitize.js). Endpoint CMS
 * menerima session cookie dari /login atau header Authorization: Bearer.
 * Tombol Simpan juga bisa dipicu dengan keyboard Ctrl+S (Cmd+S di macOS).
 */

(function () {
  'use strict';

  const holder = document.getElementById('quill-editor');
  if (!holder) return;

  const getEl = (id) => document.getElementById(id);
  const outputEl = getEl('quill-output');
  const statusEl = getEl('quill-status');
  const btnSave = getEl('quill-save');
  const btnLoad = getEl('quill-load');
  const btnReset = getEl('quill-reset');

  let statusTimer = null;

  /**
   * Pesan singkat di samping tombol (aman bila elemen status tidak ada).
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

  /**
   * Baca metadata target CMS dari atribut `mirrel-data-json`.
   * Mendukung JSON valid maupun format literal sederhana
   * `{id: '12',table: 'posts'}` seperti yang ditulis di view EJS.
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
      // Bukan JSON valid: lanjut ke parser longgar di bawah.
    }

    const idMatch = raw.match(/\bid\s*:\s*['"]?([^'",}\s]+)['"]?/i);
    const tableMatch = raw.match(/\btable\s*:\s*['"]([^'"]+)['"]/i);
    if (idMatch && tableMatch) return { id: idMatch[1], table: tableMatch[1] };

    return null;
  }

  const cmsTarget = readEditorMeta(holder);

  // Quill 2 UMD dari jsDelivr mengekspor global `Quill`.
  const Quill = window.Quill;
  if (!Quill) {
    flash('Quill gagal dimuat: periksa koneksi CDN.');
    return;
  }

  // post.content di-escape EJS di dalam holder; textContent mengembalikannya
  // sebagai string HTML asli. Kosongkan holder dulu agar Quill bersih.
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

  /** HTML semantik Quill -> format yang diterima cleanHtml() server. */
  function currentHtml() {
    return typeof quill.getSemanticHTML === 'function'
      ? quill.getSemanticHTML()
      : quill.root.innerHTML;
  }

  /** Ganti seluruh isi editor dengan HTML baru. */
  function setHtml(html) {
    quill.setContents([]);
    if (html) quill.clipboard.dangerouslyPasteHTML(html);
  }

  /** Tampilkan HTML hasil editor di panel <pre> (textContent = aman). */
  function renderOutput(html) {
    if (outputEl) outputEl.textContent = html;
  }

  // Handler gambar: pakai URL http/https agar lolos sanitize-html server;
  // data URL base64 dari upload lokal akan dibuang cleanHtml().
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

  /** Alamat endpoint CMS untuk record yang sedang diedit. */
  function cmsUrl() {
    if (!cmsTarget) return null;
    const table = encodeURIComponent(cmsTarget.table);
    const id = encodeURIComponent(cmsTarget.id);
    return `/api/v1/cms/${table}/${id}`;
  }

  /**
   * Nonaktifkan tombol selama request berjalan dan pulihkan label aslinya.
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
   * Panggil REST API CMS global. Session cookie ikut terkirim (same-origin)
   * sehingga user yang login lewat /login tidak perlu menempel JWT manual.
   *
   * @param {'GET'|'PUT'} method
   * @param {object} [body]
   * @returns {Promise<object>} payload JSON { success, message, data }
   */
  async function cmsRequest(method, body) {
    const url = cmsUrl();
    if (!url) throw new Error('Metadata mirrel-data-json pada #quill-editor tidak valid.');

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
      // Response bukan JSON (mis. halaman error): pakai fallback status code.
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

  /** Simpan konten editor ke database lewat PUT /api/v1/cms/:table/:id. */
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

      // Simpan hasil yang sudah dibersihkan server sebagai baseline Reset.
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

  // Ctrl+S (Windows/Linux) atau Cmd+S (macOS) menyimpan ke server dan
  // mencegah dialog "Save Page" bawaan browser. Listener dipasang di fase
  // capture agar tetap menangkap event sebelum handler keyboard Quill.
  window.addEventListener('keydown', (event) => {
    const modifier = (event.ctrlKey || event.metaKey) && !event.altKey;
    const isSKey = String(event.key || '').toLowerCase() === 's' || event.code === 'KeyS';

    if (!modifier || !isSKey) return;

    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    saveContent();
  }, true);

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

  // Handle untuk debugging / integrasi lanjutan.
  window.mirrelEditor = quill;
  window.mirrelQuill = quill;
})();
