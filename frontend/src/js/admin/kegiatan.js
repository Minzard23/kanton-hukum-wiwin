import { api, requireLogin } from './api.js';
import { el, toast, initShell, tglWaktu } from './ui.js';

const elDaftar = document.getElementById('daftar');
const elHalaman = document.getElementById('halaman');
let me;
let halaman = 1;

// ---------- Daftar ----------
let permintaan = 0;
async function muat() {
  const nomor = ++permintaan;
  const r = await api('GET', `/berita?limit=10&page=${halaman}&t=${Date.now()}`);
  if (nomor !== permintaan) return; // ada permintaan yang lebih baru, abaikan yang ini
  if (!r.data.length) {
    elDaftar.replaceChildren(el('div', { class: 'px-5 py-12 text-center text-sm text-mute' }, 'Belum ada kegiatan. Klik "+ Tulis Kegiatan" untuk membuat yang pertama.'));
  } else {
    elDaftar.replaceChildren(...r.data.map(baris));
  }
  const prev = el('button', { type: 'button', class: 'rounded-md border border-garis px-3 py-1.5 font-bold hover:border-hijau disabled:opacity-40', onclick: () => { halaman -= 1; muat(); } }, '← Sebelumnya');
  const next = el('button', { type: 'button', class: 'rounded-md border border-garis px-3 py-1.5 font-bold hover:border-hijau disabled:opacity-40', onclick: () => { halaman += 1; muat(); } }, 'Berikutnya →');
  prev.disabled = r.page <= 1;
  next.disabled = r.page >= r.pages;
  elHalaman.replaceChildren(...[el('span', {}, `${r.total} kegiatan · halaman ${r.page} dari ${r.pages}`), r.pages > 1 ? el('span', { class: 'flex gap-2' }, prev, next) : null].filter(Boolean));
}

function baris(b) {
  const foto = b.gambar
    ? el('img', { src: b.gambar, alt: '', class: 'size-16 flex-none rounded-lg object-cover', loading: 'lazy' })
    : el('span', { class: 'grid size-16 flex-none place-items-center rounded-lg bg-hijau-muda text-[11px] font-bold text-hijau' }, 'Tanpa foto');
  const aksi = el('div', { class: 'flex flex-wrap gap-2' },
    el('a', { href: `/kegiatan/${b.slug}`, target: '_blank', rel: 'noopener', class: 'rounded-md border border-garis px-2.5 py-1.5 text-xs font-bold hover:border-hijau hover:text-hijau' }, 'Lihat'),
    el('button', { type: 'button', class: 'rounded-md border border-garis px-2.5 py-1.5 text-xs font-bold hover:border-hijau hover:text-hijau', onclick: () => buka(b.id) }, 'Ubah'),
    me.role === 'admin' ? el('button', { type: 'button', class: 'rounded-md border border-[#e8c5c0] px-2.5 py-1.5 text-xs font-bold text-[#8a2a20] hover:bg-[#f6dedb]', onclick: () => hapus(b) }, 'Hapus') : null);
  return el('div', { class: 'flex flex-wrap items-center gap-4 border-b border-garis px-5 py-4 last:border-b-0' },
    foto,
    el('div', { class: 'min-w-[200px] flex-1' },
      el('b', { class: 'block text-[15px] font-bold leading-snug text-hijau-tua' }, b.judul),
      el('span', { class: 'mt-0.5 block text-[13px] text-mute' }, tglWaktu(b.tanggal) + (b.jumlah_foto > 1 ? ` · ${b.jumlah_foto} foto` : ''))),
    aksi);
}

async function hapus(b) {
  if (!confirm(`Hapus kegiatan "${b.judul}"?\n\nKegiatan hilang dari website dan tidak bisa dikembalikan.`)) return;
  try {
    await api('DELETE', '/berita/' + b.id);
    toast('Kegiatan dihapus.');
    if (elDaftar.children.length === 1 && halaman > 1) halaman -= 1;
    muat();
  } catch (ex) { alert(ex.message); }
}

// ---------- Form tulis / ubah ----------
const dlg = document.getElementById('dlg-kegiatan');
const form = document.getElementById('form-kegiatan');
const err = document.getElementById('b-error');
const inJudul = document.getElementById('b-judul');
const inIsi = document.getElementById('b-isi');
const inFoto = document.getElementById('b-foto');
const wadahFoto = document.getElementById('b-foto-daftar');
const btnFoto = document.getElementById('b-foto-btn');
const infoFoto = document.getElementById('b-foto-info');
const btnSimpan = document.getElementById('b-simpan');
const FOTO_MAKS = 5;
const INFO_AWAL = 'Bisa pilih beberapa sekaligus. Foto pertama jadi sampul. Ukuran otomatis dikecilkan.';

let editId = null;
// Foto di form, berurutan. Foto lama: { id, src }. Foto baru: { data (base64 JPEG), src }.
let fotos = [];

function gambarFoto() {
  const tombol = (teks, judul, aksi, cls = '') => el('button', { type: 'button', title: judul, 'aria-label': judul, class: `grid size-7 place-items-center rounded-md bg-white/90 text-sm font-bold text-hijau-tua shadow hover:bg-white ${cls}`, onclick: aksi }, teks);
  wadahFoto.replaceChildren(...fotos.map((f, i) => el('div', { class: 'relative overflow-hidden rounded-lg border border-garis bg-latar' },
    el('img', { src: f.src, alt: `Foto ${i + 1}`, class: 'aspect-[4/3] w-full object-cover' }),
    i === 0 ? el('span', { class: 'absolute left-1.5 top-1.5 rounded bg-oranye px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-white' }, 'Sampul') : null,
    el('div', { class: 'absolute right-1.5 top-1.5 flex gap-1' },
      i > 0 ? tombol('←', 'Geser ke kiri', () => geser(i, -1)) : null,
      i < fotos.length - 1 ? tombol('→', 'Geser ke kanan', () => geser(i, 1)) : null,
      tombol('×', 'Hapus foto', () => { fotos.splice(i, 1); gambarFoto(); }, '!text-[#8a2a20]')))));
  const penuh = fotos.length >= FOTO_MAKS;
  btnFoto.classList.toggle('hidden', penuh);
  infoFoto.textContent = penuh ? `Sudah ${FOTO_MAKS} foto (maksimal).` : INFO_AWAL;
}

function geser(i, arah) {
  const j = i + arah;
  [fotos[i], fotos[j]] = [fotos[j], fotos[i]];
  gambarFoto();
}

function kosongkan() {
  form.reset();
  err.classList.add('hidden');
  fotos = [];
  gambarFoto();
}

document.getElementById('btn-tulis').addEventListener('click', () => {
  editId = null;
  kosongkan();
  document.getElementById('b-judul-dlg').textContent = 'Tulis Kegiatan';
  btnSimpan.textContent = 'Terbitkan';
  dlg.showModal();
});

async function buka(id) {
  try {
    const b = await api('GET', '/berita/id/' + id);
    editId = id;
    kosongkan();
    inJudul.value = b.judul;
    inIsi.value = b.isi;
    fotos = b.foto.map((f) => ({ id: f.id, src: f.url }));
    gambarFoto();
    document.getElementById('b-judul-dlg').textContent = 'Ubah Kegiatan';
    btnSimpan.textContent = 'Simpan perubahan';
    dlg.showModal();
  } catch (ex) { alert(ex.message); }
}

document.getElementById('b-batal').addEventListener('click', () => dlg.close());

// Foto dikecilkan di browser: sisi terpanjang maks 1200 px, JPEG. Hasilnya harus <= 380 KB.
const BATAS_KB = 380;
function kecilkan(file) {
  return new Promise((resolve, reject) => {
    // Dibaca sebagai data: (bukan blob:) karena pengaman halaman hanya mengizinkan gambar 'self' dan data:
    const baca = new FileReader();
    baca.onerror = () => reject(new Error('File itu tidak bisa dibaca.'));
    baca.onload = () => {
      const img = new Image();
      img.onload = () => {
        let lebar = img.naturalWidth; let tinggi = img.naturalHeight;
        const maks = 1200;
        const skala = Math.min(1, maks / Math.max(lebar, tinggi));
        lebar = Math.round(lebar * skala); tinggi = Math.round(tinggi * skala);
        const c = document.createElement('canvas');
        c.width = lebar; c.height = tinggi;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; // PNG transparan -> latar putih
        ctx.fillRect(0, 0, lebar, tinggi);
        ctx.drawImage(img, 0, 0, lebar, tinggi);
        let q = 0.85;
        let data = c.toDataURL('image/jpeg', q);
        while (data.length * 0.75 > BATAS_KB * 1024 && q > 0.4) { q -= 0.1; data = c.toDataURL('image/jpeg', q); }
        if (data.length * 0.75 > BATAS_KB * 1024) reject(new Error('Foto terlalu besar, coba foto lain.'));
        else resolve(data);
      };
      img.onerror = () => reject(new Error('File itu bukan foto yang bisa dibuka.'));
      img.src = baca.result;
    };
    baca.readAsDataURL(file);
  });
}

inFoto.addEventListener('change', async () => {
  const pilihan = [...inFoto.files];
  inFoto.value = '';
  if (!pilihan.length) return;
  err.classList.add('hidden');
  const sisa = FOTO_MAKS - fotos.length;
  const diambil = pilihan.slice(0, sisa);
  const gagal = [];
  infoFoto.textContent = 'Memproses foto…';
  for (const f of diambil) {
    if (f.size > 15 * 1024 * 1024) { gagal.push(`${f.name}: lebih dari 15 MB`); continue; }
    try {
      const data = await kecilkan(f);
      fotos.push({ data: data.replace(/^data:image\/jpeg;base64,/, ''), src: data });
    } catch (ex) { gagal.push(`${f.name}: ${ex.message}`); }
  }
  gambarFoto();
  const pesan = [];
  if (pilihan.length > sisa) pesan.push(`Hanya ${sisa} foto yang dimasukkan, maksimal ${FOTO_MAKS} per kegiatan.`);
  if (gagal.length) pesan.push(gagal.join(' '));
  if (pesan.length) { err.textContent = pesan.join(' '); err.classList.remove('hidden'); }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.classList.add('hidden');
  const body = {
    judul: inJudul.value,
    isi: inIsi.value,
    foto: fotos.map((f) => (f.id ? { id: f.id } : { data: f.data })),
  };
  btnSimpan.disabled = true;
  try {
    if (editId) await api('PUT', '/berita/' + editId, body);
    else await api('POST', '/berita', body);
    dlg.close();
    toast(editId ? 'Perubahan disimpan.' : 'Kegiatan terbit di website.');
    if (!editId) halaman = 1;
    muat();
  } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
  finally { btnSimpan.disabled = false; }
});

(async () => {
  me = await requireLogin();
  initShell(me);
  await muat();
})();
