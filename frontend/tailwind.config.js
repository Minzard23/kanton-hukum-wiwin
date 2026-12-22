/**
 * PUSAT PENGATURAN TAMPILAN.
 * Ganti warna / font di sini, lalu jalankan ulang "npm run build" (atau biarkan "npm run dev" menyala).
 * Seluruh halaman (website publik + panel admin) ikut berubah.
 *
 * Cara pakai di HTML:  bg-hijau  text-oranye  border-garis  bg-hijau-tua  dll.
 */
module.exports = {
  content: ['./src/**/*.{html,js}'],
  theme: {
    extend: {
      colors: {
        hijau: {
          DEFAULT: '#0b5d41', // hijau utama (header, tombol hijau)
          tua: '#073826',     // hijau tua (judul, kartu gelap)
          gelap: '#052b1d',   // hijau paling gelap (top bar, footer)
          muda: '#e6f4ec',    // hijau sangat muda (latar kotak)
        },
        oranye: {
          DEFAULT: '#ffa200', // oranye utama (tombol, aksen)
          tua: '#c97100',     // oranye tua (hover, teks kecil)
        },
        ink: '#14261f',       // warna teks utama
        mute: '#55676c',      // warna teks redup
        garis: '#dfe8e4',     // warna garis / border
        latar: '#f5f8f6',     // latar abu-hijau muda antar bagian
      },
      fontFamily: {
        sans: ['Montserrat', 'system-ui', 'sans-serif'],
      },
    },
  },
};
