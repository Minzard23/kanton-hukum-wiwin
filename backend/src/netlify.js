// Pintu masuk untuk Netlify: seluruh API Express dijalankan sebagai satu fungsi Netlify.
// (Di laptop dipakai src/server.js lewat  npm run dev.)
const serverless = require('serverless-http');
const app = require('./app');

const jalankan = serverless(app);

exports.handler = async (event, context) => {
  // Netlify mengarahkan /api/* ke fungsi ini; kembalikan ke alamat /api/... yang dikenal Express.
  const awalan = '/.netlify/functions/api';
  if (event.path && event.path.startsWith(awalan)) {
    event.path = '/api' + event.path.slice(awalan.length);
  }
  return jalankan(event, context);
};
