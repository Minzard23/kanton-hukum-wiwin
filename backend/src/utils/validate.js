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

module.exports = { LAYANAN, STATUS, ROLES, clean, validateKonsultasi, validateEmail, validatePassword };
