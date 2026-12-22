// Fungsi pengecekan isian. Setiap fungsi mengembalikan { error } atau { value }.

const LAYANAN = [
  'Konsultasi Hukum', 'Mediasi', 'Pendampingan', 'Konsiliasi', 'Arbitrase',
  'Litigasi Perdata', 'Litigasi Pidana', 'Lainnya / belum tahu',
];
const STATUS = ['baru', 'dihubungi', 'dijadwalkan', 'selesai', 'tidak_lanjut'];
const ROLES = ['admin', 'staf'];

// Buang karakter kontrol (kecuali baris baru) dan rapikan spasi di ujung.
function clean(v, { multiline = false } = {}) {
  if (typeof v !== 'string') return '';
  let s = v.replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  if (!multiline) s = s.replace(/\s+/g, ' ');
  return s.trim();
}

function validateKonsultasi(body = {}) {
  const nama = clean(body.nama);
  const telepon = clean(body.telepon);
  const tanggal = clean(body.tanggal);
  const layanan = clean(body.layanan);
  const deskripsi = clean(body.deskripsi, { multiline: true });

  if (nama.length < 2 || nama.length > 100) return { error: 'Nama lengkap wajib diisi (2 sampai 100 huruf).' };

  const digits = telepon.replace(/\D/g, '');
  if (!/^[0-9+\-\s()]+$/.test(telepon) || digits.length < 9 || digits.length > 15) {
    return { error: 'Nomor handphone tidak valid.' };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || Number.isNaN(Date.parse(tanggal))) {
    return { error: 'Tanggal konsultasi tidak valid.' };
  }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const picked = new Date(`${tanggal}T00:00:00`);
  const max = new Date(today); max.setFullYear(max.getFullYear() + 1);
  const min = new Date(today); min.setDate(min.getDate() - 1); // toleransi selisih zona waktu
  if (picked < min || picked > max) return { error: 'Tanggal konsultasi harus hari ini atau sesudahnya (maksimal 1 tahun ke depan).' };

  if (!LAYANAN.includes(layanan)) return { error: 'Jenis layanan tidak dikenali.' };
  if (deskripsi.length < 10 || deskripsi.length > 2000) return { error: 'Deskripsi permasalahan harus 10 sampai 2000 karakter.' };

  return { value: { nama, telepon, tanggal, layanan, deskripsi } };
}

// ---------- Berita ----------
const GAMBAR_MAKS = 400 * 1024; // per foto, setelah dikecilkan di browser
const FOTO_MAKS = 5;

// "Judul Berita Ini!" -> "judul-berita-ini"
function slugify(teks) {
  const s = String(teks || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60).replace(/-+$/g, '');
  return s || 'berita';
}

// foto: undefined = tidak diubah. Array (urutan = urutan tampil, yang pertama jadi sampul), isinya
// { id } untuk foto lama yang dipertahankan, atau { data } (base64 JPEG) untuk foto baru.
function validateBerita(body = {}) {
  const judul = clean(body.judul);
  const isi = clean(body.isi, { multiline: true });
  if (judul.length < 5 || judul.length > 150) return { error: 'Judul wajib diisi (5 sampai 150 karakter).' };
  if (isi.length < 20 || isi.length > 20000) return { error: 'Isi berita harus 20 sampai 20.000 karakter.' };

  let foto; // undefined
  if (body.foto !== undefined) {
    if (!Array.isArray(body.foto)) return { error: 'Foto tidak valid.' };
    if (body.foto.length > FOTO_MAKS) return { error: `Foto maksimal ${FOTO_MAKS} per berita.` };
    foto = [];
    for (const f of body.foto) {
      if (f && Number.isInteger(f.id) && f.id > 0 && f.data === undefined) { foto.push({ id: f.id }); continue; }
      if (!f || typeof f.data !== 'string') return { error: 'Foto tidak valid.' };
      const b64 = f.data.replace(/^data:image\/jpeg;base64,/, '');
      if (!/^[A-Za-z0-9+/=\s]+$/.test(b64)) return { error: 'Foto tidak valid.' };
      const buf = Buffer.from(b64, 'base64');
      if (buf.length < 100 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return { error: 'Foto harus berformat JPEG.' };
      if (buf.length > GAMBAR_MAKS) return { error: 'Foto terlalu besar (maksimal 400 KB per foto setelah dikecilkan).' };
      foto.push({ buf });
    }
  }
  return { value: { judul, isi, foto } };
}

function validateEmail(v) {
  const email = clean(v).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return { error: 'Email tidak valid.' };
  return { value: email };
}

function validatePassword(v) {
  if (typeof v !== 'string' || v.length < 10) return { error: 'Password minimal 10 karakter.' };
  if (v.length > 72) return { error: 'Password maksimal 72 karakter.' };
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return { error: 'Password harus berisi huruf dan angka.' };
  return { value: v };
}

module.exports = { LAYANAN, STATUS, ROLES, clean, slugify, validateBerita, validateKonsultasi, validateEmail, validatePassword };
