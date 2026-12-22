// Koneksi database SQLite dan definisi tabel.
// Tabel baru untuk tahap berikutnya (jadwal perkara, cuti) ditambahkan di bagian SCHEMA di bawah.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('./config');

if (config.dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
}

const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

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
db.exec(SCHEMA);

module.exports = db;
