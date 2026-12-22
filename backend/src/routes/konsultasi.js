// /api/konsultasi : formulir publik + daftar calon klien untuk admin dan staf
const express = require('express');
const db = require('../db');
const config = require('../config');
const limits = require('../middleware/limits');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { STATUS, clean, validateKonsultasi } = require('../utils/validate');
const { notifyKonsultasi } = require('../notify');

const router = express.Router();

// ---------- PUBLIK: pengunjung website mengirim formulir ----------
router.post('/', limits.konsultasi, async (req, res) => {
  const body = req.body || {};

  // Kolom jebakan "website": disembunyikan dari manusia, hanya bot yang mengisinya.
  // Kalau terisi, pura-pura berhasil tapi tidak disimpan.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return res.status(201).json({ ok: true, wa: null });
  }

  const v = validateKonsultasi(body);
  if (v.error) return res.status(400).json({ error: v.error });

  const { nama, telepon, tanggal, layanan, deskripsi } = v.value;
  const newId = await db.insert(
    'INSERT INTO konsultasi (nama, telepon, tanggal, layanan, deskripsi) VALUES (?, ?, ?, ?, ?)',
    [nama, telepon, tanggal, layanan, deskripsi],
  );

  // Email pemberitahuan (jika diaktifkan). Gagal kirim tidak boleh menggagalkan formulir.
  await notifyKonsultasi({ id: newId, nama, telepon, tanggal, layanan });

  const pesan =
    `Halo Kantor Hukum Wiwin & Rekan, saya ${nama}. ` +
    `Saya sudah mengisi formulir konsultasi di website (no. ${newId}) ` +
    `untuk layanan ${layanan}, rencana tanggal ${tanggal}.`;
  const wa = `https://wa.me/${config.waNumber}?text=${encodeURIComponent(pesan)}`;

  res.status(201).json({ ok: true, id: newId, wa });
});

// ---------- PRIVAT: hanya yang sudah login ----------
router.use(requireAuth);

const SELECT_ROW = `
  SELECT k.*, u.nama AS ditangani_nama
  FROM konsultasi k LEFT JOIN users u ON u.id = k.ditangani_oleh`;

router.get('/stats', async (req, res) => {
  const rows = await db.all('SELECT status, COUNT(*)::int AS n FROM konsultasi GROUP BY status');
  const out = { total: 0 };
  STATUS.forEach((s) => (out[s] = 0));
  rows.forEach((r) => { out[r.status] = r.n; out.total += r.n; });
  res.json(out);
});

router.get('/', async (req, res) => {
  const where = [];
  const args = [];

  const status = clean(String(req.query.status || ''));
  if (status) {
    if (!STATUS.includes(status)) return res.status(400).json({ error: 'Status tidak dikenali.' });
    where.push('k.status = ?');
    args.push(status);
  }

  const q = clean(String(req.query.q || '')).slice(0, 100);
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    where.push("(k.nama ILIKE ? ESCAPE '\\' OR k.telepon ILIKE ? ESCAPE '\\' OR k.layanan ILIKE ? ESCAPE '\\')");
    args.push(like, like, like);
  }

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = (await db.get(`SELECT COUNT(*)::int AS n FROM konsultasi k ${w}`, args)).n;
  const data = await db.all(
    `${SELECT_ROW} ${w} ORDER BY k.created_at DESC, k.id DESC LIMIT ? OFFSET ?`,
    [...args, limit, (page - 1) * limit],
  );

  res.json({ data, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

router.get('/:id', async (req, res) => {
  const row = await db.get(`${SELECT_ROW} WHERE k.id = ?`, [Number(req.params.id) || 0]);
  if (!row) return res.status(404).json({ error: 'Data tidak ditemukan.' });
  res.json(row);
});

router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id) || 0;
  const row = await db.get('SELECT * FROM konsultasi WHERE id = ?', [id]);
  if (!row) return res.status(404).json({ error: 'Data tidak ditemukan.' });

  const body = req.body || {};
  let status = row.status;
  let catatan = row.catatan;

  if (body.status !== undefined) {
    if (!STATUS.includes(body.status)) return res.status(400).json({ error: 'Status tidak dikenali.' });
    status = body.status;
  }
  if (body.catatan !== undefined) {
    catatan = clean(String(body.catatan), { multiline: true });
    if (catatan.length > 2000) return res.status(400).json({ error: 'Catatan maksimal 2000 karakter.' });
  }

  await db.run(
    `UPDATE konsultasi SET status = ?, catatan = ?, ditangani_oleh = ?, updated_at = ${db.NOW} WHERE id = ?`,
    [status, catatan, req.user.id, id],
  );

  res.json(await db.get(`${SELECT_ROW} WHERE k.id = ?`, [id]));
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const info = await db.run('DELETE FROM konsultasi WHERE id = ?', [Number(req.params.id) || 0]);
  if (!info.changes) return res.status(404).json({ error: 'Data tidak ditemukan.' });
  res.json({ ok: true });
});

module.exports = router;
