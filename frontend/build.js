/**
 * Perakit halaman. Tugasnya sederhana:
 *   1. Ambil tiap file di src/pages/ (isinya cuma bagian tengah halaman),
 *   2. Bungkus dengan kerangka dari src/layouts/ (header + footer dipakai bersama),
 *   3. Simpan hasilnya ke folder dist/ (ini yang tayang di browser),
 *   4. Salin folder public/ (gambar, font, PDF) dan src/js/ ke dist/.
 *
 * Jadi mengubah menu atau footer cukup di SATU tempat: src/partials/header.html / footer.html
 *
 * Di bagian atas tiap file halaman ada komentar pengaturan, contoh:
 *   <!--{"title":"Judul halaman","description":"Deskripsi untuk Google","nav":"tim"}-->
 *   - title / description : untuk tab browser dan Google
 *   - nav    : nama menu yang disorot (beranda, pimpinan, tim, layanan, pengalaman, kontak, konsultasi)
 *   - layout : "site" (default, ada header + footer) atau "admin" (panel admin)
 *   - banner : judul besar di pita hijau atas halaman dalam (crumb = teks jejak, kalau beda dari judul)
 *   - scripts: daftar file JavaScript halaman itu, contoh ["/js/konsultasi.js"]
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

const read = (p) => fs.readFileSync(p, 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b);
    else fs.copyFileSync(a, b);
  }
}

function build() {
  // dist/css dibuat oleh Tailwind, jadi jangan dihapus total: hapus semuanya kecuali css
  fs.mkdirSync(DIST, { recursive: true });
  for (const name of fs.readdirSync(DIST)) {
    if (name === 'css') continue;
    fs.rmSync(path.join(DIST, name), { recursive: true, force: true });
  }

  const layouts = {
    site: read(path.join(SRC, 'layouts', 'site.html')),
    admin: read(path.join(SRC, 'layouts', 'admin.html')),
  };
  const partials = {};
  for (const f of fs.readdirSync(path.join(SRC, 'partials'))) {
    partials[path.basename(f, '.html')] = read(path.join(SRC, 'partials', f));
  }

  const pagesDir = path.join(SRC, 'pages');
  let count = 0;
  for (const file of walk(pagesDir).filter((f) => f.endsWith('.html'))) {
    let html = read(file);
    let meta = {};
    const m = html.match(/^\s*<!--(\{[\s\S]*?\})-->/);
    if (m) {
      try { meta = JSON.parse(m[1]); } catch (e) { throw new Error(`Pengaturan di ${file} bukan JSON yang benar: ${e.message}`); }
      html = html.slice(m[0].length);
    }

    // Judul halaman dalam (pita hijau di atas): cukup isi "banner":"Judul" di pengaturan halaman
    if (meta.banner) {
      html = (partials.banner || '')
        .replace('{{h1}}', meta.banner)
        .replace('{{crumb}}', meta.crumb || meta.banner) + html;
    }

    const layout = layouts[meta.layout || 'site'];
    if (!layout) throw new Error(`Layout "${meta.layout}" tidak ada (file ${file})`);

    const scripts = (meta.scripts || []).map((s) => `<script type="module" src="${s}"></script>`).join('\n');

    let out = layout
      .replace('{{header}}', partials.header || '')
      .replace('{{footer}}', partials.footer || '')
      .replace('{{content}}', () => html)
      .replace('{{scripts}}', scripts)
      .replace(/\{\{title\}\}/g, esc(meta.title || 'Kantor Hukum Wiwin, S.H., M.H. & Rekan'))
      .replace(/\{\{description\}\}/g, esc(meta.description || ''));

    // Sisipan partial di dalam halaman: {{partial:nama}} -> isi src/partials/nama.html
    out = out.replace(/\{\{partial:([a-z-]+)\}\}/g, (_, name) => partials[name] || '');

    // Menu yang sedang aktif: {{on:tim}} berubah jadi kelas penanda kalau halaman ini "nav":"tim"
    out = out.replace(/\{\{on:([a-z]+)\}\}/g, (_, name) =>
      meta.nav === name ? 'border-oranye text-white' : 'border-transparent');

    const rel = path.relative(pagesDir, file);
    const target = path.join(DIST, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, out);
    count += 1;
  }

  copyDir(path.join(ROOT, 'public'), DIST);
  copyDir(path.join(SRC, 'js'), path.join(DIST, 'js'));
  console.log(`[build] ${count} halaman dibuat di dist/`);
}

if (require.main === module) build();
module.exports = { build };
