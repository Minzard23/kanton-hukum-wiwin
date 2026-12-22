// Formulir konsultasi publik: kirim ke backend (POST /api/konsultasi).
const form = document.getElementById('form-konsultasi');
const errBox = document.getElementById('form-error');
const sukses = document.getElementById('form-sukses');
const tombol = document.getElementById('form-kirim');
const waLink = document.getElementById('wa-lanjut');

// Server gratis di Render tidur kalau lama sepi. Begitu halaman ini dibuka, "dibangunkan" dulu
// supaya saat formulir dikirim servernya sudah siap.
fetch('/api/health', { cache: 'no-store' }).catch(() => {});

// Tanggal paling awal = hari ini (jam lokal)
const tgl = document.getElementById('tanggal');
if (tgl) {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  tgl.min = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function tampilError(teks) {
  errBox.textContent = teks;
  errBox.classList.remove('hidden');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errBox.classList.add('hidden');

  const data = Object.fromEntries(new FormData(form).entries());
  const wajib = [['nama', 'Nama lengkap'], ['telepon', 'No. handphone'], ['tanggal', 'Tanggal konsultasi'], ['layanan', 'Jenis layanan'], ['deskripsi', 'Deskripsi permasalahan']];
  const kosong = wajib.filter(([k]) => !String(data[k] || '').trim());
  if (kosong.length) return tampilError('Mohon lengkapi: ' + kosong.map((k) => k[1]).join(', ') + '.');

  tombol.disabled = true;
  tombol.textContent = 'Mengirim...';
  try {
    const res = await fetch('/api/konsultasi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Gagal mengirim. Silakan coba lagi.');

    form.classList.add('hidden');
    if (json.wa) waLink.href = json.wa;
    else waLink.classList.add('hidden');
    sukses.classList.remove('hidden');
    sukses.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err) {
    tampilError(err.message === 'Failed to fetch' ? 'Tidak bisa terhubung ke server. Coba lagi, atau hubungi kami lewat WhatsApp.' : err.message);
    tombol.disabled = false;
    tombol.textContent = 'Kirim Permintaan Konsultasi';
  }
});
