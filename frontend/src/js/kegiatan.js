// Kegiatan di website publik. Satu file untuk tiga tempat:
//  - beranda   : 4 kegiatan terbaru (#kegiatan-beranda)
//  - /kegiatan   : semua kegiatan, per halaman (#kegiatan-daftar)
//  - /kegiatan/x : satu kegiatan lengkap (#kegiatan-baca)
// Semua teks dipasang lewat textContent, jadi isi kegiatan tidak bisa menyisipkan HTML/script.

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function tanggal(sql) {
  const d = new Date(String(sql).replace(' ', 'T') + 'Z'); // database menyimpan waktu UTC
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

function buat(tag, kelas, teks) {
  const n = document.createElement(tag);
  if (kelas) n.className = kelas;
  if (teks != null) n.textContent = teks;
  return n;
}

async function ambil(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

function kartu(b) {
  const a = buat('a', 'group flex flex-col overflow-hidden rounded-xl border border-garis border-t-4 border-t-oranye bg-white transition hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(7,56,38,.12)]');
  a.href = `/kegiatan/${encodeURIComponent(b.slug)}`;

  const foto = buat('div', 'relative aspect-[16/10] w-full overflow-hidden bg-hijau-muda');
  if (b.gambar) {
    const img = buat('img', 'size-full object-cover transition duration-500 group-hover:scale-105');
    img.src = b.gambar; img.alt = ''; img.loading = 'lazy';
    foto.append(img);
    if (b.jumlah_foto > 1) foto.append(buat('span', 'absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white', `${b.jumlah_foto} foto`));
  } else {
    foto.className += ' grid place-items-center';
    foto.append(buat('span', 'text-xs font-extrabold uppercase tracking-[.2em] text-hijau/60', 'Wiwin & Rekan'));
  }

  const isi = buat('div', 'flex flex-1 flex-col px-5 pb-6 pt-5');
  isi.append(
    buat('div', 'eyebrow', tanggal(b.tanggal)),
    buat('h3', 'mt-2.5 text-[18px] font-extrabold leading-[1.3]', b.judul),
    buat('p', 'mb-4 mt-2.5 flex-1 text-[14.5px] text-mute', b.ringkasan),
    buat('span', 'text-xs font-extrabold uppercase leading-none tracking-[.1em] text-hijau group-hover:text-oranye-tua', 'Baca selengkapnya →'),
  );
  a.append(foto, isi);
  return a;
}

// ---------- Beranda ----------
async function beranda(sec) {
  try {
    const r = await ambil('/api/berita?limit=4&page=1');
    if (!r.data.length) return; // belum ada kegiatan: bagian ini tetap tersembunyi
    document.getElementById('kegiatan-kartu').replaceChildren(...r.data.map(kartu));
    sec.classList.remove('hidden');
  } catch { /* gagal memuat: beranda tetap tampil tanpa bagian kegiatan */ }
}

// ---------- Halaman semua kegiatan ----------
async function daftar(wadah) {
  const page = Math.max(parseInt(new URLSearchParams(location.search).get('halaman'), 10) || 1, 1);
  try {
    const r = await ambil(`/api/berita?limit=9&page=${page}`);
    if (!r.data.length) { document.getElementById('kegiatan-kosong').classList.remove('hidden'); return; }
    wadah.replaceChildren(...r.data.map(kartu));
    if (r.pages > 1) {
      const nav = document.getElementById('kegiatan-halaman');
      const tombol = (teks, ke, aktif) => {
        const a = buat('a', `rounded-lg border-2 px-4 py-2.5 text-sm font-bold ${aktif ? 'border-hijau bg-hijau text-white' : 'border-garis text-hijau hover:border-hijau'}`, teks);
        a.href = ke === 1 ? '/kegiatan' : `/kegiatan?halaman=${ke}`;
        if (aktif) a.setAttribute('aria-current', 'page');
        return a;
      };
      const isi = [];
      if (r.page > 1) isi.push(tombol('← Sebelumnya', r.page - 1, false));
      for (let i = 1; i <= r.pages; i++) isi.push(tombol(String(i), i, i === r.page));
      if (r.page < r.pages) isi.push(tombol('Berikutnya →', r.page + 1, false));
      nav.replaceChildren(...isi);
    }
  } catch { document.getElementById('kegiatan-gagal').classList.remove('hidden'); }
}

// Foto kegiatan: satu baris yang bisa digeser ke kanan (jari di HP, tombol panah di komputer).
function galeri(urls, judul) {
  if (!urls.length) return;
  const slide = document.getElementById('baca-slide');
  slide.replaceChildren(...urls.map((u, i) => {
    const img = buat('img', 'aspect-[16/10] w-full flex-none snap-center object-cover');
    img.src = u; img.alt = urls.length > 1 ? `${judul} (foto ${i + 1})` : judul;
    if (i > 0) img.loading = 'lazy';
    return img;
  }));
  document.getElementById('baca-galeri').classList.remove('hidden');
  if (urls.length < 2) return;

  const prev = document.getElementById('baca-prev');
  const next = document.getElementById('baca-next');
  const hitung = document.getElementById('baca-hitung');
  [prev, next].forEach((b) => { b.classList.remove('hidden'); b.classList.add('grid'); });
  hitung.classList.remove('hidden');
  const posisi = () => Math.round(slide.scrollLeft / (slide.clientWidth || 1));
  const perbarui = () => { hitung.textContent = `${posisi() + 1} / ${urls.length}`; };
  const pindah = (arah) => slide.scrollTo({ left: (posisi() + arah) * slide.clientWidth, behavior: 'smooth' });
  prev.addEventListener('click', () => pindah(-1));
  next.addEventListener('click', () => pindah(1));
  slide.addEventListener('scroll', perbarui, { passive: true });
  slide.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); pindah(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); pindah(-1); }
  });
  perbarui();
}

// ---------- Satu kegiatan ----------
async function baca() {
  const status = document.getElementById('baca-status');
  const slug = decodeURIComponent(location.pathname.replace(/\/+$/, '').split('/').pop() || '');
  try {
    if (!slug || slug === 'baca-kegiatan') throw new Error('404');
    const b = await ambil('/api/berita/' + encodeURIComponent(slug));
    document.title = `${b.judul} | Kantor Hukum Wiwin & Rekan`;
    document.getElementById('baca-tanggal').textContent = tanggal(b.tanggal);
    document.getElementById('baca-judul').textContent = b.judul;
    document.getElementById('baca-teks').replaceChildren(
      ...b.isi.split(/\n{2,}/).map((p) => buat('p', 'whitespace-pre-line', p.trim())).filter((p) => p.textContent),
    );
    status.classList.add('hidden');
    document.getElementById('baca-isi').classList.remove('hidden');
    galeri(b.foto || [], b.judul); // setelah isi tampil, supaya lebar slide sudah bisa diukur
  } catch (ex) {
    status.textContent = ex.message === '404' ? 'Kegiatan tidak ditemukan. Mungkin sudah dihapus.' : 'Kegiatan belum bisa dimuat. Coba muat ulang halaman ini.';
  }
}

const sBeranda = document.getElementById('kegiatan-beranda');
const sDaftar = document.getElementById('kegiatan-daftar');
if (sBeranda) beranda(sBeranda);
else if (sDaftar) daftar(sDaftar);
else if (document.getElementById('kegiatan-baca')) baca();
