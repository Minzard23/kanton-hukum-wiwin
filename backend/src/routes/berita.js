// /api/berita : berita kantor. Dibaca publik (beranda + halaman Berita), ditulis oleh admin/staf yang login.
const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { slugify, validateBerita } = require('../utils/validate');

const router = express.Router();

// Kolom untuk daftar (tanpa isi penuh dan tanpa isi foto, supaya ringan).
const KOLOM_DAFTAR = `id, slug, judul, left(isi, 400) AS cuplikan, (gambar IS NOT NULL) AS ada_gambar,
  created_at, updated_at`;

function ringkas(teks, maks = 150) {
  const t = String(teks).replace(/\s+/g, ' ').trim();
  if (t.length <= maks) return t;
  return t.slice(0, maks).replace(/\s+\S*$/, '') + '…';
}

function urlGambar(r) {
  // "v" = penanda versi, supaya browser mengambil foto baru begitu foto diganti
  return r.ada_gambar ? `/api/berita/gambar/${r.id}?v=${encodeURIComponent(r.updated_at.replace(/\D/g, ''))}` : null;
}

function itemDaftar(r) {
  return { id: r.id, slug: r.slug, judul: r.judul, ringkasan: ringkas(r.cuplikan), gambar: urlGambar(r), tanggal: r.created_at };
}

// ---------- PUBLIK ----------
router.get('/', async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const total = (await db.get('SELECT COUNT(*)::int AS n FROM berita')).n;
  const rows = await db.all(
    `SELECT ${KOLOM_DAFTAR} FROM berita ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [limit, (page - 1) * limit],
  );
  res.set('Cache-Control', 'public, max-age=30');
  res.json({ data: rows.map(itemDaftar), total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

// Foto sampul (harus sebelum /:slug)
router.get('/gambar/:id', async (req, res) => {
  const row = await db.get('SELECT gambar FROM berita WHERE id = ?', [Number(req.params.id) || 0]);
  if (!row || !row.gambar) return res.status(404).json({ error: 'Foto tidak ditemukan.' });
  res.set({
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(Buffer.from(row.gambar));
});

router.get('/:slug', async (req, res) => {
  const r = await db.get(
    `SELECT id, slug, judul, isi, (gambar IS NOT NULL) AS ada_gambar, created_at, updated_at FROM berita WHERE slug = ?`,
    [String(req.params.slug).slice(0, 100)],
  );
  if (!r) return res.status(404).json({ error: 'Berita tidak ditemukan.' });
  res.set('Cache-Control', 'public, max-age=30');
  res.json({ id: r.id, slug: r.slug, judul: r.judul, isi: r.isi, gambar: urlGambar(r), tanggal: r.created_at, diubah: r.updated_at });
});

// ---------- PRIVAT: admin dan staf yang login ----------
router.use(requireAuth);

// Untuk form ubah: isi lengkap berdasarkan nomor
router.get('/id/:id', async (req, res) => {
  const r = await db.get(
    `SELECT id, slug, judul, isi, (gambar IS NOT NULL) AS ada_gambar, created_at, updated_at FROM berita WHERE id = ?`,
    [Number(req.params.id) || 0],
  );
  if (!r) return res.status(404).json({ error: 'Berita tidak ditemukan.' });
  res.json({ id: r.id, slug: r.slug, judul: r.judul, isi: r.isi, gambar: urlGambar(r), tanggal: r.created_at });
});

router.post('/', async (req, res) => {
  const v = validateBerita(req.body);
  if (v.error) return res.status(400).json({ error: v.error });
  const { judul, isi, gambar } = v.value;

  // slug sementara dulu (harus unik), lalu diganti "judul-id" setelah nomornya diketahui
  const id = await db.insert(
    'INSERT INTO berita (judul, slug, isi, gambar, dibuat_oleh) VALUES (?, ?, ?, ?, ?)',
    [judul, `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, isi, gambar || null, req.user.id],
  );
  const slug = `${slugify(judul)}-${id}`;
  await db.run('UPDATE berita SET slug = ? WHERE id = ?', [slug, id]);
  res.status(201).json({ ok: true, id, slug });
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id) || 0;
  const ada = await db.get('SELECT id FROM berita WHERE id = ?', [id]);
  if (!ada) return res.status(404).json({ error: 'Berita tidak ditemukan.' });

  const v = validateBerita(req.body);
  if (v.error) return res.status(400).json({ error: v.error });
  const { judul, isi, gambar } = v.value;

  // slug tidak diubah supaya tautan yang sudah dibagikan tetap jalan
  if (gambar === undefined) {
    await db.run(`UPDATE berita SET judul = ?, isi = ?, updated_at = ${db.NOW} WHERE id = ?`, [judul, isi, id]);
  } else {
    await db.run(`UPDATE berita SET judul = ?, isi = ?, gambar = ?, updated_at = ${db.NOW} WHERE id = ?`, [judul, isi, gambar, id]);
  }
  res.json({ ok: true });
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const r = await db.run('DELETE FROM berita WHERE id = ?', [Number(req.params.id) || 0]);
  if (!r.changes) return res.status(404).json({ error: 'Berita tidak ditemukan.' });
  res.json({ ok: true });
});

module.exports = router;
