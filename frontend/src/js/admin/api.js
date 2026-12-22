// Pembungkus pemanggilan API backend. Token login ada di cookie (tidak terbaca JavaScript);
// kode CSRF disimpan di memori halaman dan dikirim di setiap permintaan yang mengubah data.
let csrf = '';

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export function setCsrf(t) { csrf = t || ''; }

export async function api(method, url, body) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrf) headers['X-CSRF-Token'] = csrf;

  let res;
  try {
    res = await fetch('/api' + url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError('Tidak bisa terhubung ke server.', 0);
  }
  const json = await res.json().catch(() => ({}));

  // Sesi habis -> kembali ke halaman login (kecuali sedang di halaman login itu sendiri)
  if (res.status === 401 && !location.pathname.startsWith('/admin/login')) {
    location.href = '/admin/login';
    throw new ApiError(json.error || 'Silakan login lagi.', 401);
  }
  if (!res.ok) throw new ApiError(json.error || 'Terjadi kesalahan.', res.status);
  return json;
}

// Dipanggil di awal tiap halaman admin: pastikan sudah login, kembalikan data user.
export async function requireLogin() {
  const r = await api('GET', '/auth/me');
  setCsrf(r.csrf);
  return r.user;
}
