// /api/berita : berita kantor. Dibaca publik (beranda + halaman Berita), ditulis oleh admin/staf yang login.
// Satu berita boleh punya sampai 5 foto; foto pertama jadi sampul.
const express = require('express');
const db = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { slugify, validateBerita } = require('../utils/validate');

const router = express.Router();

function ringkas(teks, maks = 150) {
  const t = String(teks).replace(/\s+/g, ' ').trim();
  if (t.length <= maks) return t;
  return t.slice(0, maks).replace(/\s+\S*$/, '') + '…';
}

// Foto tidak pernah diubah isinya (hanya ditambah/dihapus), jadi alamatnya aman di-cache lama.
const urlFoto = (id) => `/api/berita/gambar/${id}`;

async function fotoDari(beritaId) {
  const rows = await db.all('SELECT id FROM berita_foto WHERE berita_id = ? ORDER BY urutan, id', [beritaId]);
  return rows.map((r) => ({ id: r.id, url: urlFoto(r.id) }));
}

// ---------- PUBLIK ----------
router.get('/', async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const total = (await db.get('SELECT COUNT(*)::int AS n FROM berita')).n;
  const rows = await db.all(
    `SELECT b.id, b.slug, b.judul, left(b.isi, 400) AS cuplikan, b.created_at,
       (SELECT f.id FROM berita_foto f WHERE f.berita_id = b.id ORDER BY f.urutan, f.id LIMIT 1) AS sampul,
       (SELECT COUNT(*)::int FROM berita_foto f WHERE f.berita_id = b.id) AS jumlah_foto
     FROM berita b ORDER BY b.created_at DESC, b.id DESC LIMIT ? OFFSET ?`,
    [limit, (page - 1) * limit],
  );
  res.set('Cache-Control', 'public, max-age=30');
  res.json({
    data: rows.map((r) => ({
      id: r.id, slug: r.slug, judul: r.judul, ringkasan: ringkas(r.cuplikan), tanggal: r.created_at,
      gambar: r.sampul ? urlFoto(r.sampul) : null, jumlah_foto: r.jumlah_foto,
    })),
    total, page, pages: Math.max(Math.ceil(total / limit), 1),
  });
});

// Satu foto (harus sebelum /:slug)
router.get('/gambar/:id', async (req, res) => {
  const row = await db.get('SELECT gambar FROM berita_foto WHERE id = ?', [Number(req.params.id) || 0]);
  if (!row) return res.status(404).json({ error: 'Foto tidak ditemukan.' });
  res.set({
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(Buffer.from(row.gambar));
});

router.get('/:slug', async (req, res) => {
  const r = await db.get('SELECT id, slug, judul, isi, created_at, updated_at FROM berita WHERE slug = ?', [String(req.params.slug).slice(0, 100)]);
  if (!r) return res.status(404).json({ error: 'Berita tidak ditemukan.' });
  const foto = await fotoDari(r.id);
  res.set('Cache-Control', 'public, max-age=30');
  res.json({
    id: r.id, slug: r.slug, judul: r.judul, isi: r.isi, tanggal: r.created_at, diubah: r.updated_at,
    gambar: foto[0] ? foto[0].url : null, foto: foto.map((f) => f.url),
  });
});

// ---------- PRIVAT: admin dan staf yang login ----------
router.use(requireAuth);

// Untuk form ubah: isi lengkap dan daftar foto berdasarkan nomor
router.get('/id/:id', async (req, res) => {
  const r = await db.get('SELECT id, slug, judul, isi, created_at FROM berita WHERE id = ?', [Number(req.params.id) || 0]);
  if (!r) return res.status(404).json({ error: 'Berita tidak ditemukan.' });
  res.json({ id: r.id, slug: r.slug, judul: r.judul, isi: r.isi, tanggal: r.created_at, foto: await fotoDari(r.id) });
});

router.post('/', async (req, res) => {
  const v = validateBerita(req.body);
  if (v.error) return res.status(400).json({ error: v.error });
  const { judul, isi, foto = [] } = v.value;
  if (foto.some((f) => f.id)) return res.status(400).json({ error: 'Foto tidak valid.' });

  // slug sementara dulu (harus unik), lalu diganti "judul-id" setelah nomornya diketahui
  const id = await db.insert(
    'INSERT INTO berita (judul, slug, isi, dibuat_oleh) VALUES (?, ?, ?, ?)',
    [judul, `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, isi, req.user.id],
  );
  const slug = `${slugify(judul)}-${id}`;
  await db.run('UPDATE berita SET slug = ? WHERE id = ?', [slug, id]);
  for (let i = 0; i < foto.length; i++) {
    await db.insert('INSERT INTO berita_foto (berita_id, urutan, gambar) VALUES (?, ?, ?)', [id, i, foto[i].buf]);
  }
  res.status(201).json({ ok: true, id, slug });
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id) || 0;
  const ada = await db.get('SELECT id FROM berita WHERE id = ?', [id]);
  if (!ada) return res.status(404).json({ error: 'Berita tidak ditemukan.' });

  const v = validateBerita(req.body);
  if (v.error) return res.status(400).json({ error: v.error });
  const { judul, isi, foto } = v.value;

  // Foto lama yang dipertahankan harus memang milik berita ini
  let lama = [];
  if (foto) {
    lama = (await db.all('SELECT id FROM berita_foto WHERE berita_id = ?', [id])).map((r) => r.id);
    if (foto.some((f) => f.id && !lama.includes(f.id))) return res.status(400).json({ error: 'Foto tidak valid.' });
    if (new Set(foto.filter((f) => f.id).map((f) => f.id)).size !== foto.filter((f) => f.id).length) return res.status(400).json({ error: 'Foto tidak valid.' });
  }

  // slug tidak diubah supaya tautan yang sudah dibagikan tetap jalan
  await db.run(`UPDATE berita SET judul = ?, isi = ?, updated_at = ${db.NOW} WHERE id = ?`, [judul, isi, id]);

  if (foto) {
    const tetap = foto.filter((f) => f.id).map((f) => f.id);
    for (const fid of lama) if (!tetap.includes(fid)) await db.run('DELETE FROM berita_foto WHERE id = ?', [fid]);
    for (let i = 0; i < foto.length; i++) {
      if (foto[i].id) await db.run('UPDATE berita_foto SET urutan = ? WHERE id = ?', [i, foto[i].id]);
      else await db.insert('INSERT INTO berita_foto (berita_id, urutan, gambar) VALUES (?, ?, ?)', [id, i, foto[i].buf]);
    }
  }
  res.json({ ok: true });
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const r = await db.run('DELETE FROM berita WHERE id = ?', [Number(req.params.id) || 0]);
  if (!r.changes) return res.status(404).json({ error: 'Berita tidak ditemukan.' });
  res.json({ ok: true });
});

module.exports = router;
