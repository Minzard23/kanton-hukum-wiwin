// /api/users : kelola akun tim (hanya admin)
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAuth, requireAdmin, publicUser } = require('../middleware/auth');
const { ROLES, clean, validateEmail, validatePassword } = require('../utils/validate');

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/', async (req, res) => {
  const rows = await db.all('SELECT * FROM users ORDER BY role, nama');
  res.json(rows.map(publicUser));
});

router.post('/', async (req, res) => {
  const { nama, email, password, role } = req.body || {};
  const n = clean(String(nama || ''));
  if (n.length < 2 || n.length > 100) return res.status(400).json({ error: 'Nama wajib diisi (2 sampai 100 huruf).' });
  const em = validateEmail(email);
  if (em.error) return res.status(400).json({ error: em.error });
  const pw = validatePassword(password);
  if (pw.error) return res.status(400).json({ error: pw.error });
  const r = ROLES.includes(role) ? role : 'staf';

  if (await db.get('SELECT 1 FROM users WHERE lower(email) = lower(?)', [em.value])) {
    return res.status(409).json({ error: 'Email itu sudah terdaftar.' });
  }
  const hash = await bcrypt.hash(pw.value, 12);
  const newId = await db.insert('INSERT INTO users (nama, email, password_hash, role) VALUES (?, ?, ?, ?)', [n, em.value, hash, r]);
  res.status(201).json(publicUser(await db.get('SELECT * FROM users WHERE id = ?', [newId])));
});

router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id) || 0;
  const user = await db.get('SELECT * FROM users WHERE id = ?', [id]);
  if (!user) return res.status(404).json({ error: 'Akun tidak ditemukan.' });

  const body = req.body || {};
  let { nama, role, aktif, password_hash, token_version } = user;

  if (body.nama !== undefined) {
    nama = clean(String(body.nama));
    if (nama.length < 2 || nama.length > 100) return res.status(400).json({ error: 'Nama wajib diisi (2 sampai 100 huruf).' });
  }
  if (body.role !== undefined) {
    if (!ROLES.includes(body.role)) return res.status(400).json({ error: 'Peran tidak dikenali.' });
    role = body.role;
  }
  if (body.aktif !== undefined) aktif = body.aktif ? 1 : 0;

  // Jaga agar admin tidak mengunci dirinya sendiri atau menghabiskan semua admin.
  const adminTurun = user.role === 'admin' && (role !== 'admin' || !aktif);
  if (adminTurun) {
    if (id === req.user.id) return res.status(400).json({ error: 'Anda tidak bisa menurunkan atau menonaktifkan akun Anda sendiri.' });
    const sisa = (await db.get("SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin' AND aktif = 1 AND id != ?", [id])).n;
    if (sisa < 1) return res.status(400).json({ error: 'Harus tersisa minimal satu admin aktif.' });
  }

  if (body.password !== undefined) {
    const pw = validatePassword(body.password);
    if (pw.error) return res.status(400).json({ error: pw.error });
    password_hash = await bcrypt.hash(pw.value, 12);
    token_version += 1; // memaksa user itu login ulang
  }
  if (aktif !== user.aktif || role !== user.role) token_version += 1;

  await db.run('UPDATE users SET nama = ?, role = ?, aktif = ?, password_hash = ?, token_version = ? WHERE id = ?',
    [nama, role, aktif, password_hash, token_version, id]);

  res.json(publicUser(await db.get('SELECT * FROM users WHERE id = ?', [id])));
});

module.exports = router;
