import { api, setCsrf } from './api.js';

const form = document.getElementById('form-login');
const err = document.getElementById('login-error');
const btn = document.getElementById('login-kirim');

// Kalau sudah login, langsung masuk ke dashboard
api('GET', '/auth/me').then(() => { location.replace('/admin/'); }).catch(() => {});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.classList.add('hidden');
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  if (!email || !password) {
    err.textContent = 'Isi email dan password.';
    err.classList.remove('hidden');
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Memeriksa...';
  try {
    const r = await api('POST', '/auth/login', { email, password });
    setCsrf(r.csrf);
    location.href = '/admin/';
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove('hidden');
    btn.disabled = false;
    btn.textContent = 'Masuk';
  }
});
