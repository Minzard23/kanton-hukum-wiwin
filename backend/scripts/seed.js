// Membuat akun admin pertama dari isi file .env.   Jalankan:  npm run seed
// Password TIDAK ditulis di kode ini. Isi sendiri ADMIN_PASSWORD di file .env, lalu hapus lagi setelah selesai.
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const db = require('../src/db');
const { clean, validateEmail, validatePassword } = require('../src/utils/validate');

(async () => {
  const nama = clean(process.env.ADMIN_NAMA || 'Admin');
  const em = validateEmail(process.env.ADMIN_EMAIL);
  const pw = validatePassword(process.env.ADMIN_PASSWORD);

  if (em.error || pw.error) {
    console.error('\nGagal: isi dulu ADMIN_EMAIL dan ADMIN_PASSWORD di file .env');
    console.error('- ' + (em.error || 'Email OK'));
    console.error('- ' + (pw.error || 'Password OK'));
    process.exit(1);
  }

  const ada = await db.get('SELECT id FROM users WHERE lower(email) = lower(?)', [em.value]);
  if (ada) {
    console.log(`Akun ${em.value} sudah ada, tidak ada yang diubah.`);
    process.exit(0);
  }

  const hash = await bcrypt.hash(pw.value, 12);
  await db.run("INSERT INTO users (nama, email, password_hash, role) VALUES (?, ?, ?, 'admin')", [nama, em.value, hash]);
  console.log(`Akun admin dibuat: ${em.value}`);
  console.log('Sekarang HAPUS isi ADMIN_PASSWORD dari file .env supaya tidak tersimpan polos.');
  console.log(`(database: ${config.databaseUrl ? 'Postgres online' : 'file lokal'})`);
  await db.close();
})();
