// Koneksi database (PostgreSQL) dan definisi tabel.
//
// Dua mode:
//  - Online (Netlify) : DATABASE_URL diisi alamat Postgres dari Neon.
//  - Di laptop        : DATABASE_URL kosong. Dipakai PGlite (Postgres yang jalan di dalam Node),
//                       datanya disimpan di folder data/kantor-db. Tidak perlu install atau akun apa pun.
// Keduanya Postgres asli, jadi perintah SQL-nya sama.
//
// Tabel baru ditambahkan di bagian SCHEMA di bawah.
const fs = require('fs');
const path = require('path');
const config = require('./config');

// Waktu disimpan sebagai teks "2026-12-22 04:07:56" (UTC), sama seperti sebelumnya.
const NOW = "to_char(now() at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS')";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  nama          TEXT NOT NULL,
  email         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','staf')),
  aktif         INTEGER NOT NULL DEFAULT 1,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT ${NOW}
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (lower(email));

CREATE TABLE IF NOT EXISTS konsultasi (
  id             SERIAL PRIMARY KEY,
  nama           TEXT NOT NULL,
  telepon        TEXT NOT NULL,
  tanggal        TEXT NOT NULL,
  layanan        TEXT NOT NULL,
  deskripsi      TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'baru'
                 CHECK (status IN ('baru','dihubungi','dijadwalkan','selesai','tidak_lanjut')),
  catatan        TEXT NOT NULL DEFAULT '',
  ditangani_oleh INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at     TEXT NOT NULL DEFAULT ${NOW},
  updated_at     TEXT NOT NULL DEFAULT ${NOW}
);
CREATE INDEX IF NOT EXISTS idx_konsultasi_status ON konsultasi (status);
CREATE INDEX IF NOT EXISTS idx_konsultasi_created ON konsultasi (created_at DESC);

CREATE TABLE IF NOT EXISTS berita (
  id          SERIAL PRIMARY KEY,
  judul       TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  isi         TEXT NOT NULL,
  gambar      BYTEA,
  dibuat_oleh INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT ${NOW},
  updated_at  TEXT NOT NULL DEFAULT ${NOW}
);
CREATE INDEX IF NOT EXISTS idx_berita_created ON berita (created_at DESC, id DESC);

-- Foto berita (maksimal 5 per berita). Kolom berita.gambar adalah peninggalan versi satu-foto: isinya
-- dipindahkan ke tabel ini lalu dikosongkan.
CREATE TABLE IF NOT EXISTS berita_foto (
  id         SERIAL PRIMARY KEY,
  berita_id  INTEGER NOT NULL REFERENCES berita(id) ON DELETE CASCADE,
  urutan     INTEGER NOT NULL DEFAULT 0,
  gambar     BYTEA NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_berita_foto_berita ON berita_foto (berita_id, urutan, id);
INSERT INTO berita_foto (berita_id, urutan, gambar)
  SELECT b.id, 0, b.gambar FROM berita b WHERE b.gambar IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM berita_foto f WHERE f.berita_id = b.id);
UPDATE berita SET gambar = NULL WHERE gambar IS NOT NULL;
`;

// Pembungkus tunggal: apa pun mesinnya, hasilnya { rows, rowCount }.
let engine;
function makeEngine() {
  if (config.databaseUrl) {
    const { Pool, types } = require('pg');
    types.setTypeParser(20, (v) => Number(v)); // COUNT(*) kembali sebagai angka, bukan teks
    const pool = new Pool({
      connectionString: config.databaseUrl,
      // Di Netlify tiap fungsi cukup satu koneksi (Neon yang membagi koneksinya).
      max: process.env.NETLIFY ? 1 : 5,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000,
      // Neon mewajibkan koneksi terenkripsi; sslmode=require di alamat sudah cukup, ini cadangannya.
      ssl: /sslmode=disable|localhost|127\.0\.0\.1/.test(config.databaseUrl) ? false : { rejectUnauthorized: false },
    });
    pool.on('error', (e) => console.error('[db] koneksi menganggur error:', e.message));
    return {
      exec: (sql) => pool.query(sql),
      query: async (sql, args) => { const r = await pool.query(sql, args); return { rows: r.rows, rowCount: r.rowCount }; },
      close: () => pool.end(),
    };
  }
  const { PGlite } = require('@electric-sql/pglite');
  let db;
  if (config.dbDir === ':memory:') {
    db = new PGlite();
  } else {
    fs.mkdirSync(path.dirname(config.dbDir), { recursive: true });
    db = new PGlite(config.dbDir);
  }
  return {
    exec: (sql) => db.exec(sql),
    query: async (sql, args) => {
      const r = await db.query(sql, args);
      // PGlite memberi bigint (COUNT) sebagai BigInt; ubah ke angka biasa.
      const rows = r.rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'bigint' ? Number(v) : v])));
      return { rows, rowCount: r.affectedRows ?? rows.length };
    },
    close: () => db.close(),
  };
}
engine = makeEngine();

// "?" di SQL diganti menjadi $1, $2, ... (gaya Postgres). Biar kode di routes tetap ringkas.
function toPg(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

// Tabel dibuat sekali per proses (aman diulang karena IF NOT EXISTS). Kalau gagal, percobaan berikutnya mengulang.
let readyPromise = null;
function ready() {
  if (!readyPromise) {
    readyPromise = engine.exec(SCHEMA).catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

//   await db.all(sql, [args])    -> semua baris (array)
//   await db.get(sql, [args])    -> satu baris (atau undefined)
//   await db.run(sql, [args])    -> { changes }
//   await db.insert(sql, [args]) -> id baris baru (INSERT saja)
async function all(sql, args = []) {
  await ready();
  return (await engine.query(toPg(sql), args)).rows;
}
async function get(sql, args = []) {
  return (await all(sql, args))[0];
}
async function run(sql, args = []) {
  await ready();
  const r = await engine.query(toPg(sql), args);
  return { changes: r.rowCount };
}
async function insert(sql, args = []) {
  await ready();
  const r = await engine.query(`${toPg(sql)} RETURNING id`, args);
  return r.rows[0].id;
}
function close() {
  return engine.close();
}

module.exports = { ready, all, get, run, insert, close, NOW };
