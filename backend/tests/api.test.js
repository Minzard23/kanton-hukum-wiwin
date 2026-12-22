// Tes otomatis alur utama. Jalankan:  npm test
process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
// Untuk menguji ke Postgres sungguhan: isi TEST_DATABASE_URL (database harus kosong). Kalau tidak, dipakai database sementara di memori.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || '';
process.env.JWT_SECRET = 'rahasia-untuk-tes-saja-rahasia-untuk-tes-saja';

const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const db = require('../src/db');

let server; let base;
test.before(async () => {
  await db.run("INSERT INTO users (nama,email,password_hash,role) VALUES ('Admin Tes','admin@tes.id',?,'admin')",
    [bcrypt.hashSync('Password123', 4)]);
  await db.run("INSERT INTO users (nama,email,password_hash,role) VALUES ('Staf Tes','staf@tes.id',?,'staf')",
    [bcrypt.hashSync('Password123', 4)]);
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

async function call(method, url, { body, cookie, csrf } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const res = await fetch(base + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
async function login(email) {
  const r = await call('POST', '/api/auth/login', { body: { email, password: 'Password123' } });
  return { cookie: r.cookie, csrf: r.json.csrf, res: r };
}

const besok = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const form = { nama: 'Budi Santoso', telepon: '0812-3456-7890', tanggal: besok, layanan: 'Mediasi', deskripsi: 'Saya ingin berkonsultasi soal sengketa tanah warisan.' };

test('formulir publik tersimpan dan mengembalikan link WhatsApp', async () => {
  const r = await call('POST', '/api/konsultasi', { body: form });
  assert.equal(r.status, 201);
  assert.match(r.json.wa, /^https:\/\/wa\.me\/\d+\?text=/);
});

test('formulir tidak valid ditolak', async () => {
  assert.equal((await call('POST', '/api/konsultasi', { body: { ...form, nama: '' } })).status, 400);
  assert.equal((await call('POST', '/api/konsultasi', { body: { ...form, layanan: 'Ngawur' } })).status, 400);
  assert.equal((await call('POST', '/api/konsultasi', { body: { ...form, tanggal: '2001-01-01' } })).status, 400);
  assert.equal((await call('POST', '/api/konsultasi', { body: { ...form, telepon: 'abc' } })).status, 400);
});

test('kolom jebakan bot tidak menyimpan data', async () => {
  const before = (await db.get('SELECT COUNT(*)::int n FROM konsultasi')).n;
  const r = await call('POST', '/api/konsultasi', { body: { ...form, website: 'http://spam.com' } });
  assert.equal(r.status, 201);
  assert.equal((await db.get('SELECT COUNT(*)::int n FROM konsultasi')).n, before);
});

test('data calon klien tidak bisa dibuka tanpa login', async () => {
  assert.equal((await call('GET', '/api/konsultasi')).status, 401);
  assert.equal((await call('GET', '/api/konsultasi/1')).status, 401);
  assert.equal((await call('GET', '/api/users')).status, 401);
});

test('login salah ditolak, login benar berhasil', async () => {
  const bad = await call('POST', '/api/auth/login', { body: { email: 'admin@tes.id', password: 'salah' } });
  assert.equal(bad.status, 401);
  const none = await call('POST', '/api/auth/login', { body: { email: 'tidakada@tes.id', password: 'Password123' } });
  assert.equal(none.status, 401);
  const ok = await login('admin@tes.id');
  assert.equal(ok.res.status, 200);
  assert.equal(ok.res.json.user.role, 'admin');
  assert.equal(ok.res.json.user.password_hash, undefined);
});

test('staf bisa lihat dan ubah status, tapi tanpa CSRF ditolak', async () => {
  const s = await login('staf@tes.id');
  const list = await call('GET', '/api/konsultasi', { cookie: s.cookie });
  assert.equal(list.status, 200);
  assert.ok(list.json.total >= 1);
  const id = list.json.data[0].id;

  const noCsrf = await call('PATCH', `/api/konsultasi/${id}`, { cookie: s.cookie, body: { status: 'dihubungi' } });
  assert.equal(noCsrf.status, 403);

  const ok = await call('PATCH', `/api/konsultasi/${id}`, { cookie: s.cookie, csrf: s.csrf, body: { status: 'dihubungi', catatan: 'Sudah ditelepon' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.status, 'dihubungi');
  assert.equal(ok.json.ditangani_nama, 'Staf Tes');

  const bad = await call('PATCH', `/api/konsultasi/${id}`, { cookie: s.cookie, csrf: s.csrf, body: { status: 'ngawur' } });
  assert.equal(bad.status, 400);
});

test('staf tidak boleh hapus data maupun kelola akun', async () => {
  const s = await login('staf@tes.id');
  assert.equal((await call('DELETE', '/api/konsultasi/1', { cookie: s.cookie, csrf: s.csrf })).status, 403);
  assert.equal((await call('GET', '/api/users', { cookie: s.cookie })).status, 403);
});

test('admin membuat akun staf baru, lalu akun itu bisa login', async () => {
  const a = await login('admin@tes.id');
  const weak = await call('POST', '/api/users', { cookie: a.cookie, csrf: a.csrf, body: { nama: 'Intan', email: 'intan@tes.id', password: 'pendek', role: 'staf' } });
  assert.equal(weak.status, 400);
  const made = await call('POST', '/api/users', { cookie: a.cookie, csrf: a.csrf, body: { nama: 'Intan', email: 'intan@tes.id', password: 'Password123', role: 'staf' } });
  assert.equal(made.status, 201);
  assert.equal(made.json.password_hash, undefined);
  const dup = await call('POST', '/api/users', { cookie: a.cookie, csrf: a.csrf, body: { nama: 'Intan', email: 'INTAN@tes.id', password: 'Password123' } });
  assert.equal(dup.status, 409);
  assert.equal((await login('intan@tes.id')).res.status, 200);
});

test('akun dinonaktifkan langsung kehilangan akses; admin tidak bisa mematikan dirinya', async () => {
  const a = await login('admin@tes.id');
  const users = (await call('GET', '/api/users', { cookie: a.cookie })).json;
  const intan = users.find((u) => u.email === 'intan@tes.id');
  const me = users.find((u) => u.email === 'admin@tes.id');
  const i = await login('intan@tes.id');

  assert.equal((await call('PATCH', `/api/users/${intan.id}`, { cookie: a.cookie, csrf: a.csrf, body: { aktif: false } })).status, 200);
  assert.equal((await call('GET', '/api/konsultasi', { cookie: i.cookie })).status, 401);
  assert.equal((await call('PATCH', `/api/users/${me.id}`, { cookie: a.cookie, csrf: a.csrf, body: { aktif: false } })).status, 400);
});

test('ganti password mencabut sesi lama', async () => {
  const s = await login('staf@tes.id');
  const old = s.cookie;
  const r = await call('POST', '/api/auth/password', { cookie: old, csrf: s.csrf, body: { lama: 'Password123', baru: 'PasswordBaru456' } });
  assert.equal(r.status, 200);
  assert.equal((await call('GET', '/api/konsultasi', { cookie: old })).status, 401);
});

test('pencarian dan filter status', async () => {
  const a = await login('admin@tes.id');
  const q = await call('GET', '/api/konsultasi?q=Budi', { cookie: a.cookie });
  assert.ok(q.json.total >= 1);
  const none = await call('GET', '/api/konsultasi?q=zzzz', { cookie: a.cookie });
  assert.equal(none.json.total, 0);
  const st = await call('GET', '/api/konsultasi?status=dihubungi', { cookie: a.cookie });
  assert.ok(st.json.data.every((r) => r.status === 'dihubungi'));
  assert.equal((await call('GET', '/api/konsultasi?status=x', { cookie: a.cookie })).status, 400);
});
