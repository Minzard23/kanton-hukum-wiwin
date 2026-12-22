// /api/auth : login, logout, cek sesi, ganti password sendiri
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const config = require('../config');
const limits = require('../middleware/limits');
const { requireAuth, issueToken, setLoginCookie, publicUser } = require('../middleware/auth');
const { validateEmail, validatePassword } = require('../utils/validate');

const router = express.Router();

// Hash palsu: dipakai supaya waktu proses sama baik email-nya ada maupun tidak (menyulitkan penebakan email).
const DUMMY_HASH = bcrypt.hashSync('tidak-dipakai-untuk-apa-apa', 12);

router.post('/login', limits.login, async (req, res) => {
  const em = validateEmail(req.body && req.body.email);
  const password = req.body && req.body.password;
  const fail = () => res.status(401).json({ error: 'Email atau password salah.' });
  if (em.error || typeof password !== 'string' || password.length > 200) return fail();

  const user = await db.get('SELECT * FROM users WHERE lower(email) = lower(?)', [em.value]);
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !user.aktif || !ok) return fail();

  const { token, csrf } = issueToken(user);
  setLoginCookie(res, token);
  res.json({ user: publicUser(user), csrf });
});

router.post('/logout', (req, res) => {
  res.clearCookie(config.cookieName, { httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', path: '/' });
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user), csrf: req.csrf });
});

router.post('/password', requireAuth, async (req, res) => {
  const { lama, baru } = req.body || {};
  if (typeof lama !== 'string' || !(await bcrypt.compare(lama, req.user.password_hash))) {
    return res.status(400).json({ error: 'Password lama salah.' });
  }
  const pw = validatePassword(baru);
  if (pw.error) return res.status(400).json({ error: pw.error });

  const hash = await bcrypt.hash(pw.value, 12);
  // token_version naik 1 -> semua sesi login lama otomatis tidak berlaku
  await db.run('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [hash, req.user.id]);
  const fresh = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  const { token, csrf } = issueToken(fresh);
  setLoginCookie(res, token);
  res.json({ ok: true, csrf });
});

module.exports = router;
