// Koneksi database (libSQL = SQLite yang bisa dipakai online lewat Turso) dan definisi tabel.
//
// Dua mode, ditentukan oleh config.dbUrl (lihat .env):
//  - Di komputer sendiri : file lokal, contoh  file:./data/kantor.db  (tidak perlu akun apa pun)
//  - Di Vercel (online)  : database Turso, contoh  libsql://nama-db.turso.io  + TURSO_AUTH_TOKEN
//
// Tabel baru untuk tahap berikutnya ditambahkan di bagian SCHEMA di bawah.
const fs = require('fs');
const path = require('path');
const config = require('./config');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nama          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','staf')),
  aktif         INTEGER NOT NULL DEFAULT 1,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS konsultasi (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nama          TEXT NOT NULL,
  telepon       TEXT NOT NULL,
  tanggal       TEXT NOT NULL,
  layanan       TEXT NOT NULL,
  deskripsi     TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'baru'
                CHECK (status IN ('baru','dihubungi','dijadwalkan','selesai','tidak_lanjut')),
  catatan       TEXT NOT NULL DEFAULT '',
  ditangani_oleh INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_konsultasi_status ON konsultasi(status);
CREATE INDEX IF NOT EXISTS idx_konsultasi_created ON konsultasi(created_at DESC);
`;

const isLocal = config.dbUrl === ':memory:' || config.dbUrl.startsWith('file:');

function makeClient() {
  if (isLocal) {
    if (config.dbUrl.startsWith('file:')) {
      fs.mkdirSync(path.dirname(config.dbUrl.slice('file:'.length)), { recursive: true });
    }
    // Versi lengkap (bisa baca/tulis file lokal). Hanya dimuat saat dipakai di komputer sendiri.
    const { createClient } = require('@libsql/client');
    return createClient({ url: config.dbUrl });
  }
  // Versi ringan untuk database online (Turso). Ini yang berjalan di Vercel.
  const { createClient } = require('@libsql/client/web');
  return createClient({ url: config.dbUrl, authToken: config.dbToken });
}

const client = makeClient();

// Tabel dibuat sekali saja per proses (aman diulang karena memakai IF NOT EXISTS).
// Kalau gagal (misalnya koneksi putus), percobaan berikutnya mengulang dari awal.
let readyPromise = null;
function ready() {
  if (!readyPromise) {
    readyPromise = client.executeMultiple(SCHEMA).catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

// Baris dari libSQL diubah jadi objek biasa supaya mudah dikirim sebagai JSON.
const plain = (row) => Object.fromEntries(Object.keys(row).map((k) => [k, row[k]]));

// Beberapa pembantu pendek supaya kode di routes mudah dibaca:
//   await db.all(sql, [args])  -> semua baris (array)
//   await db.get(sql, [args])  -> satu baris (atau undefined)
//   await db.run(sql, [args])  -> { changes, lastInsertRowid }
async function all(sql, args = []) {
  await ready();
  const r = await client.execute({ sql, args });
  return r.rows.map(plain);
}

async function get(sql, args = []) {
  return (await all(sql, args))[0];
}

async function run(sql, args = []) {
  await ready();
  const r = await client.execute({ sql, args });
  return { changes: r.rowsAffected, lastInsertRowid: Number(r.lastInsertRowid) };
}

function close() {
  client.close();
}

module.exports = { ready, all, get, run, close };
