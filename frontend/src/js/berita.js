// Berita di website publik. Satu file untuk tiga tempat:
//  - beranda   : 4 berita terbaru (#berita-beranda)
//  - /berita   : semua berita, per halaman (#berita-daftar)
//  - /berita/x : satu berita lengkap (#berita-baca)
// Semua teks dipasang lewat textContent, jadi isi berita tidak bisa menyisipkan HTML/script.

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
  a.href = `/berita/${encodeURIComponent(b.slug)}`;

  const foto = buat('div', 'aspect-[16/10] w-full overflow-hidden bg-hijau-muda');
  if (b.gambar) {
    const img = buat('img', 'size-full object-cover transition duration-500 group-hover:scale-105');
    img.src = b.gambar; img.alt = ''; img.loading = 'lazy';
    foto.append(img);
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
    if (!r.data.length) return; // belum ada berita: bagian ini tetap tersembunyi
    document.getElementById('berita-kartu').replaceChildren(...r.data.map(kartu));
    sec.classList.remove('hidden');
  } catch { /* gagal memuat: beranda tetap tampil tanpa bagian berita */ }
}

// ---------- Halaman semua berita ----------
async function daftar(wadah) {
  const page = Math.max(parseInt(new URLSearchParams(location.search).get('halaman'), 10) || 1, 1);
  try {
    const r = await ambil(`/api/berita?limit=9&page=${page}`);
    if (!r.data.length) { document.getElementById('berita-kosong').classList.remove('hidden'); return; }
    wadah.replaceChildren(...r.data.map(kartu));
    if (r.pages > 1) {
      const nav = document.getElementById('berita-halaman');
      const tombol = (teks, ke, aktif) => {
        const a = buat('a', `rounded-lg border-2 px-4 py-2.5 text-sm font-bold ${aktif ? 'border-hijau bg-hijau text-white' : 'border-garis text-hijau hover:border-hijau'}`, teks);
        a.href = ke === 1 ? '/berita' : `/berita?halaman=${ke}`;
        if (aktif) a.setAttribute('aria-current', 'page');
        return a;
      };
      const isi = [];
      if (r.page > 1) isi.push(tombol('← Sebelumnya', r.page - 1, false));
      for (let i = 1; i <= r.pages; i++) isi.push(tombol(String(i), i, i === r.page));
      if (r.page < r.pages) isi.push(tombol('Berikutnya →', r.page + 1, false));
      nav.replaceChildren(...isi);
    }
  } catch { document.getElementById('berita-gagal').classList.remove('hidden'); }
}

// ---------- Satu berita ----------
async function baca() {
  const status = document.getElementById('baca-status');
  const slug = decodeURIComponent(location.pathname.replace(/\/+$/, '').split('/').pop() || '');
  try {
    if (!slug || slug === 'baca-berita') throw new Error('404');
    const b = await ambil('/api/berita/' + encodeURIComponent(slug));
    document.title = `${b.judul} | Kantor Hukum Wiwin & Rekan`;
    document.getElementById('baca-tanggal').textContent = tanggal(b.tanggal);
    document.getElementById('baca-judul').textContent = b.judul;
    if (b.gambar) {
      const img = document.getElementById('baca-foto');
      img.src = b.gambar; img.alt = b.judul; img.classList.remove('hidden');
    }
    document.getElementById('baca-teks').replaceChildren(
      ...b.isi.split(/\n{2,}/).map((p) => buat('p', 'whitespace-pre-line', p.trim())).filter((p) => p.textContent),
    );
    status.classList.add('hidden');
    document.getElementById('baca-isi').classList.remove('hidden');
  } catch (ex) {
    status.textContent = ex.message === '404' ? 'Berita tidak ditemukan. Mungkin sudah dihapus.' : 'Berita belum bisa dimuat. Coba muat ulang halaman ini.';
  }
}

const sBeranda = document.getElementById('berita-beranda');
const sDaftar = document.getElementById('berita-daftar');
if (sBeranda) beranda(sBeranda);
else if (sDaftar) daftar(sDaftar);
else if (document.getElementById('berita-baca')) baca();
