// Semua pengaturan backend dibaca dari sini (nilainya berasal dari file .env).
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';
const isTest = env === 'test';

let jwtSecret = process.env.JWT_SECRET || '';
if (isProd && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET wajib diisi (minimal 32 karakter) saat NODE_ENV=production. Lihat .env.example');
}
if (isProd && process.env.VERCEL && !process.env.TURSO_DATABASE_URL) {
  throw new Error('TURSO_DATABASE_URL belum diisi. Di Vercel data tidak bisa disimpan di file, pakai database Turso. Lihat README.md');
}
if (!jwtSecret) {
  // Saat development, kunci acak dibuat tiap server menyala (akibatnya login hilang saat server restart).
  jwtSecret = crypto.randomBytes(48).toString('hex');
  if (!isTest) console.warn('[config] JWT_SECRET kosong, memakai kunci sementara. Isi di file .env agar login tidak hilang saat restart.');
}

function dbUrl() {
  if (process.env.TURSO_DATABASE_URL) return process.env.TURSO_DATABASE_URL;
  const p = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'kantor.db');
  if (p === ':memory:') return ':memory:';
  // Ditulis relatif terhadap folder tempat server dijalankan, dengan garis miring biasa (aman di Windows).
  return 'file:' + path.relative(process.cwd(), path.resolve(p)).split(path.sep).join('/');
}

module.exports = {
  env,
  isProd,
  isTest,
  port: Number(process.env.PORT) || 3000,
  jwtSecret,
  jwtTtlHours: 8,
  cookieName: 'kh_token',
  cookieSecure: isProd,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  // Alamat database. Online (Vercel): isi TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN.
  // Di komputer sendiri: dibiarkan kosong, otomatis memakai file data/kantor.db.
  dbUrl: dbUrl(),
  dbToken: process.env.TURSO_AUTH_TOKEN || '',
  waNumber: (process.env.WA_NUMBER || '6281321085118').replace(/\D/g, ''),
  // Folder hasil build frontend. Kalau ada, backend ikut menayangkannya (untuk production).
  frontendDist: path.join(__dirname, '..', '..', 'frontend', 'dist'),
};
