// Titik masuk: menyalakan server.  Jalankan dengan:  npm run dev
const config = require('./config');
const app = require('./app');
const db = require('./db');

const adminCount = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get().n;
if (adminCount === 0) {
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
