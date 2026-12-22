// Pembatas jumlah permintaan, supaya tidak bisa ditebak-tebak atau dibanjiri.
const { rateLimit } = require('express-rate-limit');
const config = require('../config');

function make(windowMs, limit, error) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { error },
  });
}

module.exports = {
  // Maksimal 10 kali coba login per 15 menit per alamat IP
  login: make(15 * 60 * 1000, 10, 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.'),
  // Maksimal 8 formulir konsultasi per jam per alamat IP
  konsultasi: make(60 * 60 * 1000, 8, 'Terlalu banyak pengiriman formulir. Silakan coba lagi nanti atau hubungi kami lewat WhatsApp.'),
};
