# Kantor Hukum Wiwin, S.H., M.H. & Rekan — Website + Sistem Internal

Dua folder terpisah:

| Folder | Isi | Teknologi |
|---|---|---|
| `backend/` | Server dan database: login, data calon klien dari formulir, akun tim | Node.js + Express + libSQL (SQLite di laptop, Turso saat online) |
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
- `src/index.js` pintu masuk untuk Vercel; `src/server.js` pintu masuk untuk laptop
- `src/middleware/auth.js` pengecekan login dan hak akses
- `tests/` tes otomatis: `npm test`

## Keamanan yang sudah dipasang

Password di-hash (bcrypt), login lewat cookie httpOnly, perlindungan CSRF, pembatas percobaan login dan pengiriman formulir, validasi semua isian, header keamanan (helmet), data privat tidak di-cache, akun nonaktif langsung kehilangan akses. Peran: **admin** (kelola akun, hapus data) dan **staf** (lihat dan tindak lanjut calon klien).

Saat online (production): wajib HTTPS, `NODE_ENV=production` dan `JWT_SECRET` yang kuat (Vercel sudah HTTPS otomatis). Jangan unggah file `.env` dan folder `data/` ke GitHub (sudah dikecualikan di `.gitignore`).

## Online lewat Vercel

Di Vercel, file tidak bisa dipakai menyimpan data, jadi saat online database memakai **Turso** (gratis untuk skala kecil). Di laptop tetap memakai file `backend/data/kantor.db`, tidak perlu akun apa pun.

Susunan: satu proyek Vercel dari root repo ini. `vercel.json` membangun `frontend/` menjadi halaman statis, dan semua alamat `/api/*` dijalankan oleh `api/index.js` yang memanggil aplikasi Express di `backend/`.

1. **Buat database Turso** (turso.tech, atau lewat Vercel: Storage > Turso). Salin dua nilai: URL (`libsql://nama-db-akun.turso.io`) dan token akses.
2. **Impor repo ke Vercel** (Add New > Project > pilih repo ini). Biarkan semua pengaturan build kosong, sudah diatur di `vercel.json`.
3. **Isi Environment Variables** di Settings > Environment Variables (Production):
   - `NODE_ENV` = `production`
   - `JWT_SECRET` = teks acak panjang (buat dengan: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
   - `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN` dari langkah 1
   - `WA_NUMBER` = `6281321085118`
4. **Deploy.** Tabel database dibuat otomatis saat alamat API pertama kali dipanggil.
5. **Buat akun admin pertama.** Dari laptop, di folder `backend`, isi `.env` dengan `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, lalu jalankan `npm run seed`. Setelah itu hapus `ADMIN_PASSWORD` dari `.env`, dan kembalikan `TURSO_*` ke kosong kalau mau kembali bekerja dengan database lokal.

Catatan: paket Vercel gratis (Hobby) hanya untuk penggunaan non-komersial. Untuk website kantor hukum yang dipakai untuk usaha, cek syarat Vercel; kemungkinan perlu paket berbayar. Cadangkan data Turso secara berkala.

## Tahap berikutnya (belum dibuat)

Jadwal dan status perkara (kalau diperlukan), lalu aplikasi mobile yang memakai API backend yang sama.
