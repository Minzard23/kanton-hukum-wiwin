# Kantor Hukum Wiwin, S.H., M.H. & Rekan — Website + Sistem Internal

Dua folder terpisah:

| Folder | Isi | Teknologi |
|---|---|---|
| `backend/` | Server dan database: login, data calon klien dari formulir, akun tim | Node.js + Express + Postgres (Neon saat online, versi bawaan di laptop) |
| `frontend/` | Tampilan: website publik + panel admin | HTML + Tailwind CSS |

Mencari sesuatu? **Masalah data / login / API → `backend/`. Masalah tampilan / teks / warna → `frontend/`.**

## Pertama kali menjalankan

Butuh Node.js 20 atau lebih baru. Buka dua terminal.

**1. Backend**
```
cd backend
npm install
copy .env.example .env        (di Mac/Linux: cp .env.example .env)
```
Buka file `.env`, lalu isi:
- `JWT_SECRET` dengan teks acak panjang (buat dengan: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
- `ADMIN_EMAIL` dan `ADMIN_PASSWORD` (akun admin pertama, password minimal 10 karakter, ada huruf dan angka)

Lalu:
```
npm run seed       (membuat akun admin; setelah itu HAPUS isi ADMIN_PASSWORD dari .env)
npm run dev
```

**2. Frontend**
```
cd frontend
npm install
npm run dev        (membangun halaman + memantau perubahan)
```

Buka **http://localhost:3000** (website) dan **http://localhost:3000/admin/login** (panel admin).
Backend otomatis menayangkan hasil build frontend (`frontend/dist`), jadi cukup satu alamat.

## Mengubah tampilan (frontend)

- Warna dan font: `frontend/tailwind.config.js` (satu tempat, berlaku di semua halaman)
- Menu atas dan footer: `frontend/src/partials/header.html` dan `footer.html`
- Isi tiap halaman: `frontend/src/pages/*.html` (admin: `src/pages/admin/`)
- Foto slideshow beranda: daftar `HERO` di `frontend/src/js/site.js`
- Gambar, font, PDF company profile: `frontend/public/`
- Setelah `npm run dev` menyala, simpan file lalu refresh browser. Tanpa dev: `npm run build`.

## Struktur backend

- `src/routes/auth.js` login, logout, ganti password
- `src/routes/konsultasi.js` formulir publik + daftar calon klien (privat)
- `src/routes/users.js` kelola akun tim (khusus admin)
- `src/db.js` koneksi dan definisi tabel database (tabel baru ditambah di bagian `SCHEMA`)
- `src/server.js` pintu masuk server (laptop); `src/netlify.js` pintu masuk Netlify
- `src/middleware/auth.js` pengecekan login dan hak akses
- `tests/` tes otomatis: `npm test`

## Keamanan yang sudah dipasang

Password di-hash (bcrypt), login lewat cookie httpOnly, perlindungan CSRF, pembatas percobaan login dan pengiriman formulir, validasi semua isian, header keamanan (helmet), data privat tidak di-cache, akun nonaktif langsung kehilangan akses. Peran: **admin** (kelola akun, hapus data) dan **staf** (lihat dan tindak lanjut calon klien).

Saat online (production): wajib HTTPS (Netlify dan Render sudah otomatis), `NODE_ENV=production`, `JWT_SECRET` yang kuat, dan `DATABASE_URL`. Jangan unggah file `.env` dan folder `data/` ke GitHub (sudah dikecualikan di `.gitignore`).

## Online (gratis): Netlify + Neon

Dua layanan:

| Bagian | Layanan | Isi |
|---|---|---|
| Website dan server (API) | **Netlify** | `frontend/` jadi halaman statis; `backend/` berjalan sebagai fungsi (`netlify/functions/api.js`). Pengaturan: `netlify.toml` |
| Database | **Neon** (Postgres Free) | data calon klien dan akun admin |

Semua alamat `/api/*` diarahkan ke fungsi tersebut, jadi bagi pengunjung semuanya satu alamat dan login bekerja normal. Tidak ada server yang "tidur" seperti di Render.

**Pemasangan**
1. **Neon**: buat project (region Singapore) dan salin *connection string* (diawali `postgresql://`).
2. **Netlify**: Add new site > Import from Git > pilih repo ini. Pengaturan build dibaca dari `netlify.toml`.
3. **Environment variables** di Netlify (Site configuration > Environment variables): `NODE_ENV` = `production`, `JWT_SECRET` = teks acak minimal 32 karakter, `DATABASE_URL` = connection string Neon, `WA_NUMBER` = `6281321085118`. Lalu deploy ulang.
4. **Akun admin pertama**: dari laptop, di folder `backend`, isi `.env` dengan `DATABASE_URL` (dari Neon), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, lalu `npm run seed`. Setelah itu hapus `ADMIN_PASSWORD` dan `DATABASE_URL` dari `.env` (supaya laptop kembali memakai database lokal).

**Yang perlu diketahui**
- Neon Free: database ikut tidur kalau sepi, bangun sendiri dalam sekitar satu detik.
- Pembatas percobaan login dan formulir dihitung per fungsi yang sedang hidup, jadi lebih longgar daripada di server biasa.
- Cadangkan data secara berkala (Neon punya fitur backup di dashboard).
- Syarat paket gratis bisa berubah. Cek syarat pemakaian komersial di situs Netlify dan Neon sebelum dipakai resmi.

**Di laptop** tidak perlu akun apa pun: kalau `DATABASE_URL` kosong, data disimpan di folder `backend/data/kantor-db` (Postgres bawaan yang jalan di dalam Node).

## Tahap berikutnya (belum dibuat)

Jadwal dan status perkara (kalau diperlukan), lalu aplikasi mobile yang memakai API backend yang sama.
