// Notifikasi email saat ada permintaan konsultasi baru (lewat Resend, https://resend.com).
// Aktif hanya kalau RESEND_API_KEY dan NOTIFY_EMAIL diisi; kalau kosong, tidak terjadi apa-apa.
// Isi email sengaja TIDAK memuat uraian masalah klien (hanya nama, layanan, tanggal, nomor HP),
// supaya cerita perkara tidak ikut lewat layanan pihak ketiga. Detail dibaca di panel admin.
const config = require('./config');

// Teks biasa -> aman untuk disisipkan ke HTML.
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function notifyKonsultasi({ id, nama, telepon, tanggal, layanan }) {
  const { resendApiKey, notifyEmail, notifyFrom } = config;
  if (!resendApiKey || !notifyEmail) return false;

  const subject = `Konsultasi baru #${id}: ${nama}`.slice(0, 150);
  const text =
    `Ada permintaan konsultasi baru di website Kantor Hukum Wiwin & Rekan.\n\n` +
    `Nomor   : ${id}\nNama    : ${nama}\nNo. HP  : ${telepon}\nLayanan : ${layanan}\nTanggal : ${tanggal}\n\n` +
    `Uraian masalah tidak dikirim lewat email. Buka panel admin untuk membacanya.`;
  const html =
    `<p>Ada permintaan konsultasi baru di website <b>Kantor Hukum Wiwin &amp; Rekan</b>.</p>` +
    `<table cellpadding="4"><tr><td>Nomor</td><td>${esc(id)}</td></tr>` +
    `<tr><td>Nama</td><td>${esc(nama)}</td></tr>` +
    `<tr><td>No. HP</td><td>${esc(telepon)}</td></tr>` +
    `<tr><td>Layanan</td><td>${esc(layanan)}</td></tr>` +
    `<tr><td>Tanggal</td><td>${esc(tanggal)}</td></tr></table>` +
    `<p>Uraian masalah tidak dikirim lewat email. Buka panel admin untuk membacanya.</p>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: notifyFrom, to: [notifyEmail], subject, text, html }),
      signal: AbortSignal.timeout(5000), // jangan bikin pengunjung menunggu lama
    });
    if (!res.ok) {
      console.warn('[notify] Resend menolak, status', res.status);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[notify] gagal mengirim email:', err.name);
    return false;
  }
}

module.exports = { notifyKonsultasi };
