// Merakit aplikasi Express. Dipisah dari server.js supaya mudah diuji.
const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const config = require('./config');
const db = require('./db');

const authRoutes = require('./routes/auth');
const konsultasiRoutes = require('./routes/konsultasi');
const userRoutes = require('./routes/users');
const beritaRoutes = require('./routes/berita');

const app = express();

// Di belakang proxy (hosting) supaya alamat IP pengunjung terbaca benar untuk pembatas permintaan.
if (config.isProd) app.set('trust proxy', 1);
app.disable('x-powered-by');

// Di komputer sendiri (http, bukan https) dua pengaman khusus https dimatikan agar halaman tetap bisa dimuat.
app.use(helmet(config.isProd ? {} : {
  hsts: false,
  contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null } },
}));
// Batas data kecil untuk semua, kecuali berita (membawa foto yang sudah dikecilkan, maks 5 foto, base64 ±2,7 MB).
const jsonKecil = express.json({ limit: '20kb' });
const jsonBerita = express.json({ limit: '3mb' });
app.use((req, res, next) => (req.path.startsWith('/api/berita') ? jsonBerita : jsonKecil)(req, res, next));
app.use(cookieParser());

// CORS hanya dipakai saat frontend dijalankan di alamat/port lain (development).
if (!config.isProd) {
  app.use('/api', cors({ origin: config.frontendOrigin, credentials: true }));
}

// Data privat tidak boleh disimpan di cache browser.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Pastikan database siap (tabel dibuat kalau belum ada) sebelum permintaan apa pun diproses.
app.use('/api', async (req, res, next) => {
  try {
    await db.ready();
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/konsultasi', konsultasiRoutes);
app.use('/api/users', userRoutes);
app.use('/api/berita', beritaRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Alamat API tidak ditemukan.' }));

// Kalau frontend sudah di-build (folder frontend/dist ada), backend ikut menayangkannya.
// Jadi saat online cukup menjalankan satu server saja.
if (fs.existsSync(config.frontendDist)) {
  app.use(express.static(config.frontendDist, { extensions: ['html'] }));
  // /kegiatan/judul-123 -> satu halaman baca kegiatan yang sama (isinya diambil dari API)
  app.get('/kegiatan/:slug', (req, res) => res.sendFile(path.join(config.frontendDist, 'baca-kegiatan.html')));
  app.use((req, res) => {
    const notFound = path.join(config.frontendDist, '404.html');
    res.status(404);
    if (fs.existsSync(notFound)) res.sendFile(notFound);
    else res.type('text').send('Halaman tidak ditemukan.');
  });
}

// Penangkap error terakhir: jangan bocorkan detail teknis ke pengunjung.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Format data tidak valid.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Data terlalu besar.' });
  if (!config.isTest) console.error(err);
  res.status(500).json({ error: 'Terjadi kesalahan di server.' });
});

module.exports = app;
