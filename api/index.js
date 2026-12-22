// Titik masuk API untuk Vercel: seluruh alamat /api/* diteruskan ke aplikasi Express di folder backend.
// (vercel.json mengatur pengalihan alamatnya. Di laptop, file ini tidak dipakai.)
module.exports = require('../backend/src/app');
