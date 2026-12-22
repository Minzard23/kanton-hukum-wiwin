// Pengecekan login. Token disimpan di cookie httpOnly (tidak bisa dibaca JavaScript di browser).
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function issueToken(user) {
  const csrf = crypto.randomBytes(24).toString('hex');
  const token = jwt.sign({ sub: user.id, tv: user.token_version, csrf }, config.jwtSecret, {
    expiresIn: `${config.jwtTtlHours}h`,
  });
  return { token, csrf };
}

function setLoginCookie(res, token) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    maxAge: config.jwtTtlHours * 3600 * 1000,
    path: '/',
  });
}

function publicUser(u) {
  return { id: u.id, nama: u.nama, email: u.email, role: u.role, aktif: !!u.aktif, created_at: u.created_at };
}

async function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies[config.cookieName];
  if (!token) return res.status(401).json({ error: 'Silakan login dulu.' });

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return res.status(401).json({ error: 'Sesi login sudah berakhir. Silakan login lagi.' });
  }

  const user = await db.get('SELECT * FROM users WHERE id = ?', [payload.sub]);
  if (!user || !user.aktif || user.token_version !== payload.tv) {
    return res.status(401).json({ error: 'Sesi login tidak berlaku. Silakan login lagi.' });
  }

  // Perlindungan CSRF: semua permintaan yang mengubah data wajib membawa kode rahasia dari login.
  if (!SAFE_METHODS.has(req.method) && !safeEqual(req.get('x-csrf-token'), payload.csrf)) {
    return res.status(403).json({ error: 'Permintaan ditolak (token keamanan tidak cocok). Muat ulang halaman.' });
  }

  req.user = user;
  req.csrf = payload.csrf;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Hanya admin yang boleh melakukan ini.' });
  next();
}

module.exports = { requireAuth, requireAdmin, issueToken, setLoginCookie, publicUser };
