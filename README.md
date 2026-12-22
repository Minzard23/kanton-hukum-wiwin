# Kantor Hukum Wiwin, S.H., M.H. & Rekan — Website + Sistem Internal

Dua folder terpisah:

| Folder | Isi | Teknologi |
|---|---|---|
| `backend/` | Server dan database: login, data calon klien dari formulir, akun tim | Node.js + Express + SQLite |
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
- `src/db.js` definisi tabel database (tabel baru, misalnya jadwal perkara dan cuti, ditambah di sini)
- `src/middleware/auth.js` pengecekan login dan hak akses
- `tests/` tes otomatis: `npm test`

## Keamanan yang sudah dipasang

Password di-hash (bcrypt), login lewat cookie httpOnly, perlindungan CSRF, pembatas percobaan login dan pengiriman formulir, validasi semua isian, header keamanan (helmet), data privat tidak di-cache, akun nonaktif langsung kehilangan akses. Peran: **admin** (kelola akun, hapus data) dan **staf** (lihat dan tindak lanjut calon klien).

Saat online (production): wajib HTTPS, set `NODE_ENV=production` dan `JWT_SECRET` yang kuat, dan backup file database `backend/data/kantor.db` secara rutin. Jangan unggah file `.env` dan folder `data/` ke GitHub (sudah dikecualikan di `.gitignore`).

## Tahap berikutnya (belum dibuat)

Jadwal dan status perkara, pengajuan cuti, lalu aplikasi mobile yang memakai API backend yang sama.
