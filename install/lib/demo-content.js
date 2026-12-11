/**
 * Demo pages + posts created optionally by the installation wizard.
 * Kept inside install/ so the installer stays self-contained.
 *
 * Architecture: `pages` is the navigator, `post` is the content attached to a
 * page through `pagesId` (pages.id = post.pagesId, 1 to many).
 */
const pages = [
  {
    key: 'beranda',
    name: 'Beranda',
    slug: 'beranda',
    url: 'beranda',
    landingPage: 1,
    sorting: 1,
    metadataDescription: 'Halaman utama CMS MIRREL 9',
    themes: 'default',
  },
  {
    key: 'berita',
    name: 'Berita',
    slug: 'berita',
    url: 'berita',
    landingPage: 0,
    sorting: 2,
    metadataDescription: 'Kumpulan tulisan yang sudah dipublikasikan',
    themes: 'default',
  },
  {
    key: 'tentang-kami',
    name: 'Tentang Kami',
    slug: 'tentang-kami',
    url: 'tentang-kami',
    landingPage: 0,
    sorting: 3,
    metadataDescription: 'Profil singkat CMS MIRREL 9',
    themes: 'default',
  },
];

const posts = [
  {
    page: 'beranda',
    title: 'Selamat Datang di CMS MIRREL 9',
    slug: 'selamat-datang-di-cms-mirrel-9',
    category: 'pengumuman',
    sorting: 1,
    publishedHoursAgo: 72,
    content: `
      <p>CMS MIRREL 9 adalah starter website yang menggabungkan <strong>REST API</strong> dan
      halaman server-side rendering dengan EJS. Tabel <code>pages</code> dipakai sebagai
      navigator/struktur menu, sedangkan isi setiap halaman disimpan di tabel <code>post</code>.</p>
      <ul>
        <li><code>router</code> - mendefinisikan endpoint API dan halaman web</li>
        <li><code>controller</code> - menangani request/response</li>
        <li><code>model</code> - berkomunikasi dengan database MySQL</li>
        <li><code>helper</code> - fungsi bantu seperti JWT, hashing, slug, dan format response</li>
        <li><code>view</code> - template EJS untuk tampilan website</li>
      </ul>
      <p>Relasi konten: satu baris <code>pages</code> memiliki banyak baris <code>post</code>
      melalui <code>pages.id = post.pagesId</code>.</p>
    `,
  },
  {
    page: 'berita',
    title: 'Panduan Cepat REST API dengan JWT',
    slug: 'panduan-cepat-rest-api-dengan-jwt',
    category: 'panduan',
    sorting: 1,
    publishedHoursAgo: 24,
    content: `
      <p>Semua endpoint yang mengubah data wajib menyertakan header berikut:</p>
      <pre><code>Authorization: Bearer &lt;token&gt;</code></pre>
      <ol>
        <li>Jalankan <code>npm run db:setup</code> untuk membuat database dan data demo.</li>
        <li>Login lewat <code>POST /api/v1/auth/login</code>.</li>
        <li>Salin token, lalu kirim request <code>POST /api/v1/posts</code>.</li>
      </ol>
      <blockquote>Token default berlaku 7 hari, dapat diubah pada variabel JWT_EXPIRES_IN.</blockquote>
    `,
  },
  {
    page: 'berita',
    title: 'Tips Menulis Konten yang Mudah Dibaca',
    slug: 'tips-menulis-konten-yang-mudah-dibaca',
    category: 'tips',
    sorting: 2,
    publishedHoursAgo: 5,
    content: `
      <p>Konten yang baik bukan hanya soal isi, tetapi juga kenyamanan membaca. Gunakan paragraf
      pendek, subjudul yang jelas, dan daftar berbutir untuk informasi yang saling berkaitan.</p>
      <h2>Struktur yang disarankan</h2>
      <ul>
        <li>Satu ide utama per paragraf.</li>
        <li>Maksimal 3-4 kalimat per paragraf.</li>
        <li>Gunakan gambar bila membantu pemahaman.</li>
      </ul>
      <p>Konten post disanitasi dengan <code>sanitize-html</code> sebelum disimpan ke database.</p>
    `,
  },
  {
    page: 'tentang-kami',
    title: 'Arsitektur Pages dan Post',
    slug: 'arsitektur-pages-dan-post',
    category: 'dokumentasi',
    sorting: 1,
    publishedHoursAgo: 12,
    content: `
      <p>Struktur konten CMS ini mengikuti pola WordPress sederhana:</p>
      <ul>
        <li><code>pages</code> menyimpan navigator, URL, tema, dan metadata SEO.</li>
        <li><code>post</code> menyimpan konten yang menempel pada satu halaman lewat <code>pagesId</code>.</li>
        <li>Menghapus halaman yang masih memiliki post ditolak dengan HTTP <code>409</code>.</li>
      </ul>
    `,
  },
];

module.exports = { pages, posts };
