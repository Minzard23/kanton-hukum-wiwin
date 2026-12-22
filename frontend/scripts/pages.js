// Build PRATINJAU untuk GitHub Pages (github.io).
//
// Jalankan SETELAH `npm run build`:  node scripts/pages.js
// Hasilnya ada di folder dist-pages/ (dist/ tidak diubah).
//
// Yang berbeda dari versi penuh:
//  1. Semua alamat yang diawali "/" diberi awalan BASE_PATH, karena di github.io
//     situs ada di subfolder (contoh: /kanton-hukum-wiwin/).
//  2. Halaman admin dibuang (butuh backend, tidak bisa jalan di github.io).
//  3. Formulir konsultasi tidak menyimpan data. Tombol kirim langsung
//     menyiapkan pesan WhatsApp ke kantor (js/pratinjau.js).
//  4. Ditambah <meta name="robots" content="noindex"> supaya pratinjau
//     tidak muncul di Google.
//
// Versi penuh (backend + admin) tetap lewat `npm run build` + server backend.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'dist-pages');

// Contoh: BASE_PATH=/kanton-hukum-wiwin  (tanpa garis miring di belakang)
const BASE = (process.env.BASE_PATH || '').replace(/\/+$/, '');
const WA_NUMBER = process.env.WA_NUMBER || '6281321085118';

if (!fs.existsSync(SRC)) {
  console.error('Folder dist/ belum ada. Jalankan "npm run build" dulu.');
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });

// 2. Buang halaman admin
fs.rmSync(path.join(OUT, 'admin'), { recursive: true, force: true });
fs.rmSync(path.join(OUT, 'js', 'admin'), { recursive: true, force: true });

// Kegiatan butuh server (database), jadi tidak ada di pratinjau: buang halaman, bagian beranda, dan skripnya.
fs.rmSync(path.join(OUT, 'kegiatan.html'), { force: true });
fs.rmSync(path.join(OUT, 'baca-kegiatan.html'), { force: true });
fs.rmSync(path.join(OUT, 'js', 'kegiatan.js'), { force: true });

function semuaFile(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? semuaFile(p) : [p];
  });
}

// Ganti teks dan pastikan memang ada, supaya kalau halaman diubah kita langsung tahu.
function ganti(teks, dari, ke, nama) {
  if (!teks.includes(dari)) throw new Error(`Teks tidak ditemukan di ${nama}: ${dari.slice(0, 60)}`);
  return teks.replace(dari, ke);
}

for (const file of semuaFile(OUT)) {
  const ext = path.extname(file);
  const nama = path.relative(OUT, file);

  if (ext === '.html') {
    let h = fs.readFileSync(file, 'utf8');

    // 1. alamat berawalan "/" (bukan "//") di atribut href/src/action
    h = h.replace(/\b(href|src|action)="\/(?!\/)/g, `$1="${BASE}/`);
    // 1b. url(/...) di atribut style
    h = h.replace(/url\(\/(?!\/)/g, `url(${BASE}/`);

    // tombol Login mengarah ke panel admin yang tidak ada di pratinjau: buang saja
    h = h.replace(/\s*<a href="\/admin\/login"[^>]*>Login<\/a>/g, '');

    // kegiatan: buang bagian di beranda, skrip, dan tautan menu/footer
    h = h.replace(/<!-- KEGIATAN TERBARU[\s\S]*?<\/section>\s*/g, '');
    h = h.replace(/\s*<script type="module" src="[^"]*\/js\/kegiatan\.js"><\/script>/g, '');
    h = h.replace(/\s*<a [^>]*href="[^"]*\/kegiatan"[^>]*>Kegiatan<\/a>/g, '');

    // 4. jangan diindeks mesin pencari
    h = h.replace('</head>', '<meta name="robots" content="noindex">\n</head>');

    // 3. halaman konsultasi: pakai pratinjau.js dan sesuaikan teks supaya jujur
    if (nama === 'konsultasi.html') {
      h = ganti(
        h,
        `<script type="module" src="${BASE}/js/konsultasi.js">`,
        `<script type="module" src="${BASE}/js/pratinjau.js"></script>\n<script type="module" src="${BASE}/js/konsultasi.js">`,
        nama,
      );
      h = ganti(h, 'Data tersimpan di kantor', 'Lanjut lewat WhatsApp', nama);
      h = ganti(
        h,
        'Permintaan Anda langsung tercatat di sistem kantor. Setelah itu Anda bisa melanjutkan lewat WhatsApp.',
        'Isi formulir, lalu kirim ke kantor lewat WhatsApp.',
        nama,
      );
      h = ganti(h, 'Permintaan terkirim', 'Siap dikirim lewat WhatsApp', nama);
      h = ganti(
        h,
        'Terima kasih. Permintaan konsultasi Anda sudah diterima kantor kami. Agar lebih cepat ditanggapi, Anda bisa melanjutkan lewat WhatsApp.',
        'Ini versi pratinjau, data belum tersimpan di kantor. Silakan lanjutkan lewat WhatsApp agar permintaan Anda sampai ke kantor.',
        nama,
      );
    }
    fs.writeFileSync(file, h);
  }

  if (ext === '.css') {
    let c = fs.readFileSync(file, 'utf8');
    c = c.replace(/url\(\/(?!\/)/g, `url(${BASE}/`);
    c = c.replace(/url\("\/(?!\/)/g, `url("${BASE}/`);
    fs.writeFileSync(file, c);
  }

  if (nama === path.join('js', 'site.js')) {
    let j = fs.readFileSync(file, 'utf8');
    j = ganti(j, "'/img/hero-1.jpg'", `'${BASE}/img/hero-1.jpg'`, nama);
    j = j.replace(/'\/img\/hero-(\d)\.jpg'/g, `'${BASE}/img/hero-$1.jpg'`);
    fs.writeFileSync(file, j);
  }
}

// 3. Pengganti server: bikin tautan WhatsApp dari isian formulir
fs.writeFileSync(
  path.join(OUT, 'js', 'pratinjau.js'),
  `// Khusus pratinjau github.io: tidak ada server, jadi formulir langsung menyiapkan pesan WhatsApp.
const WA = ${JSON.stringify(WA_NUMBER)};
const asli = window.fetch.bind(window);
window.fetch = async (url, opsi) => {
  if (String(url).endsWith('/api/konsultasi')) {
    const d = JSON.parse(opsi.body);
    const pesan = 'Halo Kantor Hukum Wiwin & Rekan, saya ' + d.nama + '. Saya mengisi formulir konsultasi di website untuk layanan ' + d.layanan + ', rencana tanggal ' + d.tanggal + '.';
    const wa = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(pesan);
    return new Response(JSON.stringify({ ok: true, wa }), { status: 201, headers: { 'Content-Type': 'application/json' } });
  }
  return asli(url, opsi);
};
`,
);

console.log(`Selesai: ${path.relative(process.cwd(), OUT) || OUT}  (BASE_PATH="${BASE}")`);
