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
if (isProd && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL belum diisi. Saat online, data disimpan di database Postgres (Neon). Lihat README.md');
}
if (!jwtSecret) {
  // Saat development, kunci acak dibuat tiap server menyala (akibatnya login hilang saat server restart).
  jwtSecret = crypto.randomBytes(48).toString('hex');
  if (!isTest) console.warn('[config] JWT_SECRET kosong, memakai kunci sementara. Isi di file .env agar login tidak hilang saat restart.');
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
  // Database. Online: isi DATABASE_URL (alamat Postgres dari Neon).
  // Di komputer sendiri: DATABASE_URL dikosongkan, data disimpan di folder data/kantor-db.
  databaseUrl: process.env.DATABASE_URL || '',
  dbDir: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'kantor-db'),
  // Frontend (Netlify) meneruskan permintaan lewat proxy, jadi IP asli pengunjung dibaca dari header Netlify.
  trustNetlifyIp: process.env.TRUST_NETLIFY_IP !== 'false',
  // Notifikasi email (opsional). Kosong = tidak kirim email.
  resendApiKey: process.env.RESEND_API_KEY || '',
  notifyEmail: process.env.NOTIFY_EMAIL || '',
  notifyFrom: process.env.NOTIFY_FROM || 'Website Kantor Hukum <onboarding@resend.dev>',
  waNumber: (process.env.WA_NUMBER || '6281321085118').replace(/\D/g, ''),
  // Folder hasil build frontend. Kalau ada, backend ikut menayangkannya (untuk production).
  frontendDist: path.join(__dirname, '..', '..', 'frontend', 'dist'),
};
