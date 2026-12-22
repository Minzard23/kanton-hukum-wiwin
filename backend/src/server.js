// Titik masuk untuk komputer sendiri: menyalakan server.  Jalankan dengan:  npm run dev
// Di Render dijalankan dengan  npm start  (file yang sama).
const config = require('./config');
const app = require('./app');
const db = require('./db');

(async () => {
  const row = await db.get("SELECT COUNT(*)::int AS n FROM users WHERE role = 'admin'");
  if (row.n === 0) {
    console.warn('\n[!] Belum ada akun admin. Isi ADMIN_EMAIL dan ADMIN_PASSWORD di file .env lalu jalankan:  npm run seed\n');
  }

  const server = app.listen(config.port, () => {
    console.log(`Backend berjalan di http://localhost:${config.port}  (mode: ${config.env})`);
  });

  function shutdown() {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})().catch((err) => {
  console.error('Gagal menyalakan server:', err.message);
  process.exit(1);
});
