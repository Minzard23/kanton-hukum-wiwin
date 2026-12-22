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
- `src/server.js` pintu masuk server (laptop dan Render)
- `src/middleware/auth.js` pengecekan login dan hak akses
- `tests/` tes otomatis: `npm test`

## Keamanan yang sudah dipasang

Password di-hash (bcrypt), login lewat cookie httpOnly, perlindungan CSRF, pembatas percobaan login dan pengiriman formulir, validasi semua isian, header keamanan (helmet), data privat tidak di-cache, akun nonaktif langsung kehilangan akses. Peran: **admin** (kelola akun, hapus data) dan **staf** (lihat dan tindak lanjut calon klien).

Saat online (production): wajib HTTPS (Netlify dan Render sudah otomatis), `NODE_ENV=production`, `JWT_SECRET` yang kuat, dan `DATABASE_URL`. Jangan unggah file `.env` dan folder `data/` ke GitHub (sudah dikecualikan di `.gitignore`).

## Online (gratis): Netlify + Render + Neon

Tiga layanan, masing-masing satu tugas:

| Bagian | Layanan | Isi |
|---|---|---|
| Tampilan website | **Netlify** | hasil build `frontend/` (pengaturan: `netlify.toml`) |
| Server / API | **Render** (paket Free) | aplikasi Express di `backend/` (pengaturan: `render.yaml`) |
| Database | **Neon** (Postgres Free) | data calon klien dan akun admin |

Netlify meneruskan semua alamat `/api/*` ke Render, jadi bagi pengunjung semuanya satu alamat dan login bekerja normal.

**Urutan pemasangan**
1. **Neon**: buat akun dan project baru (pilih region terdekat, mis. Singapore). Salin *connection string* (diawali `postgresql://...`).
2. **Render**: New > Blueprint > pilih repo ini. `render.yaml` sudah mengatur semuanya, `JWT_SECRET` dibuat otomatis. Isi satu variabel: `DATABASE_URL` = connection string dari Neon. Catat alamat layanannya (`https://....onrender.com`).
3. **Netlify**: Add new site > Import from Git > pilih repo ini (pengaturan build dibaca dari `netlify.toml`). Kalau alamat Render di langkah 2 berbeda dari `kantor-hukum-wiwin-api.onrender.com`, ganti di `netlify.toml` bagian `[[redirects]]` lalu push.
4. **Akun admin pertama**: dari laptop, di folder `backend`, isi `.env` dengan `DATABASE_URL` (dari Neon), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, lalu `npm run seed`. Setelah itu hapus `ADMIN_PASSWORD` dan `DATABASE_URL` dari `.env` (supaya laptop kembali memakai database lokal).

**Yang perlu diketahui**
- Server Free di Render tidur kalau 15 menit tidak dipakai. Akses pertama setelah sepi bisa 30 sampai 60 detik. Halaman konsultasi otomatis "membangunkan" server begitu dibuka.
- Neon Free: database ikut tidur kalau sepi, bangun sendiri dalam sekitar satu detik.
- Cadangkan data secara berkala (Neon punya fitur export/backup di dashboard).
- Syarat paket gratis tiap layanan bisa berubah. Cek syarat pemakaian komersial di situs masing-masing sebelum dipakai resmi.

**Di laptop** tidak perlu akun apa pun: kalau `DATABASE_URL` kosong, data disimpan di folder `backend/data/kantor-db` (Postgres bawaan yang jalan di dalam Node).

## Tahap berikutnya (belum dibuat)

Jadwal dan status perkara (kalau diperlukan), lalu aplikasi mobile yang memakai API backend yang sama.
