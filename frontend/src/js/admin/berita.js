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
    elDaftar.replaceChildren(el('div', { class: 'px-5 py-12 text-center text-sm text-mute' }, 'Belum ada berita. Klik "+ Tulis Berita" untuk membuat yang pertama.'));
  } else {
    elDaftar.replaceChildren(...r.data.map(baris));
  }
  const prev = el('button', { type: 'button', class: 'rounded-md border border-garis px-3 py-1.5 font-bold hover:border-hijau disabled:opacity-40', onclick: () => { halaman -= 1; muat(); } }, '← Sebelumnya');
  const next = el('button', { type: 'button', class: 'rounded-md border border-garis px-3 py-1.5 font-bold hover:border-hijau disabled:opacity-40', onclick: () => { halaman += 1; muat(); } }, 'Berikutnya →');
  prev.disabled = r.page <= 1;
  next.disabled = r.page >= r.pages;
  elHalaman.replaceChildren(...[el('span', {}, `${r.total} berita · halaman ${r.page} dari ${r.pages}`), r.pages > 1 ? el('span', { class: 'flex gap-2' }, prev, next) : null].filter(Boolean));
}

function baris(b) {
  const foto = b.gambar
    ? el('img', { src: b.gambar, alt: '', class: 'size-16 flex-none rounded-lg object-cover', loading: 'lazy' })
    : el('span', { class: 'grid size-16 flex-none place-items-center rounded-lg bg-hijau-muda text-[11px] font-bold text-hijau' }, 'Tanpa foto');
  const aksi = el('div', { class: 'flex flex-wrap gap-2' },
    el('a', { href: `/berita/${b.slug}`, target: '_blank', rel: 'noopener', class: 'rounded-md border border-garis px-2.5 py-1.5 text-xs font-bold hover:border-hijau hover:text-hijau' }, 'Lihat'),
    el('button', { type: 'button', class: 'rounded-md border border-garis px-2.5 py-1.5 text-xs font-bold hover:border-hijau hover:text-hijau', onclick: () => buka(b.id) }, 'Ubah'),
    me.role === 'admin' ? el('button', { type: 'button', class: 'rounded-md border border-[#e8c5c0] px-2.5 py-1.5 text-xs font-bold text-[#8a2a20] hover:bg-[#f6dedb]', onclick: () => hapus(b) }, 'Hapus') : null);
  return el('div', { class: 'flex flex-wrap items-center gap-4 border-b border-garis px-5 py-4 last:border-b-0' },
    foto,
    el('div', { class: 'min-w-[200px] flex-1' },
      el('b', { class: 'block text-[15px] font-bold leading-snug text-hijau-tua' }, b.judul),
      el('span', { class: 'mt-0.5 block text-[13px] text-mute' }, tglWaktu(b.tanggal))),
    aksi);
}

async function hapus(b) {
  if (!confirm(`Hapus berita "${b.judul}"?\n\nBerita hilang dari website dan tidak bisa dikembalikan.`)) return;
  try {
    await api('DELETE', '/berita/' + b.id);
    toast('Berita dihapus.');
    if (elDaftar.children.length === 1 && halaman > 1) halaman -= 1;
    muat();
  } catch (ex) { alert(ex.message); }
}

// ---------- Form tulis / ubah ----------
const dlg = document.getElementById('dlg-berita');
const form = document.getElementById('form-berita');
const err = document.getElementById('b-error');
const inJudul = document.getElementById('b-judul');
const inIsi = document.getElementById('b-isi');
const inFoto = document.getElementById('b-foto');
const kotakFoto = document.getElementById('b-foto-kotak');
const imgFoto = document.getElementById('b-foto-img');
const btnHapusFoto = document.getElementById('b-foto-hapus');
const infoFoto = document.getElementById('b-foto-info');
const btnSimpan = document.getElementById('b-simpan');

let editId = null;
// undefined = foto tidak diubah, null = dihapus, string = foto baru (base64 JPEG)
let fotoBaru;

function tampilFoto(src) {
  if (src) { imgFoto.src = src; kotakFoto.classList.remove('hidden'); btnHapusFoto.classList.remove('hidden'); }
  else { imgFoto.removeAttribute('src'); kotakFoto.classList.add('hidden'); btnHapusFoto.classList.add('hidden'); }
}

function kosongkan() {
  form.reset();
  err.classList.add('hidden');
  fotoBaru = undefined;
  tampilFoto(null);
  infoFoto.textContent = 'Format JPG, PNG, atau WebP. Ukuran otomatis dikecilkan.';
}

document.getElementById('btn-tulis').addEventListener('click', () => {
  editId = null;
  kosongkan();
  document.getElementById('b-judul-dlg').textContent = 'Tulis Berita';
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
    tampilFoto(b.gambar);
    document.getElementById('b-judul-dlg').textContent = 'Ubah Berita';
    btnSimpan.textContent = 'Simpan perubahan';
    dlg.showModal();
  } catch (ex) { alert(ex.message); }
}

document.getElementById('b-batal').addEventListener('click', () => dlg.close());

btnHapusFoto.addEventListener('click', () => {
  fotoBaru = null;
  inFoto.value = '';
  tampilFoto(null);
  infoFoto.textContent = 'Foto akan dihapus saat disimpan.';
});

// Foto dikecilkan di browser: sisi terpanjang maks 1200 px, JPEG. Hasilnya harus <= 450 KB.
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
        while (data.length * 0.75 > 440 * 1024 && q > 0.4) { q -= 0.1; data = c.toDataURL('image/jpeg', q); }
        if (data.length * 0.75 > 440 * 1024) reject(new Error('Foto terlalu besar, coba foto lain.'));
        else resolve(data);
      };
      img.onerror = () => reject(new Error('File itu bukan foto yang bisa dibuka.'));
      img.src = baca.result;
    };
    baca.readAsDataURL(file);
  });
}

inFoto.addEventListener('change', async () => {
  const f = inFoto.files[0];
  if (!f) return;
  err.classList.add('hidden');
  if (f.size > 15 * 1024 * 1024) { inFoto.value = ''; err.textContent = 'Foto terlalu besar (maksimal 15 MB).'; err.classList.remove('hidden'); return; }
  try {
    const data = await kecilkan(f);
    fotoBaru = data.replace(/^data:image\/jpeg;base64,/, '');
    tampilFoto(data);
    infoFoto.textContent = `Foto siap (${Math.round(fotoBaru.length * 0.75 / 1024)} KB setelah dikecilkan).`;
  } catch (ex) {
    inFoto.value = '';
    err.textContent = ex.message;
    err.classList.remove('hidden');
  }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.classList.add('hidden');
  const body = { judul: inJudul.value, isi: inIsi.value };
  if (fotoBaru !== undefined) body.gambar = fotoBaru;
  btnSimpan.disabled = true;
  try {
    if (editId) await api('PUT', '/berita/' + editId, body);
    else await api('POST', '/berita', body);
    dlg.close();
    toast(editId ? 'Perubahan disimpan.' : 'Berita terbit di website.');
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
