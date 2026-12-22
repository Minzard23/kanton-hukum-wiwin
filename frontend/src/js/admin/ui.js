// Alat bantu tampilan panel admin.
import { api, setCsrf } from './api.js';

// Membuat elemen dengan aman (memakai textContent, jadi data dari pengunjung tidak bisa menyisipkan HTML/script).
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

export const STATUS = {
  baru: { label: 'Baru', cls: 'bg-oranye text-white' },
  dihubungi: { label: 'Dihubungi', cls: 'bg-hijau-muda text-hijau' },
  dijadwalkan: { label: 'Dijadwalkan', cls: 'bg-hijau text-white' },
  selesai: { label: 'Selesai', cls: 'bg-[#e5e7e6] text-[#3f4a47]' },
  tidak_lanjut: { label: 'Tidak lanjut', cls: 'bg-[#f6dedb] text-[#8a2a20]' },
};

export function badge(status) {
  const s = STATUS[status] || { label: status, cls: 'bg-garis text-ink' };
  return el('span', { class: `inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold uppercase leading-none tracking-[.06em] ${s.cls}` }, s.label);
}

// "2026-12-21 07:30:00" (UTC dari database) -> "21 Des 2026, 14.30" (jam lokal)
export function tglWaktu(sql) {
  const d = new Date(sql.replace(' ', 'T') + 'Z');
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function tglSaja(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

// 0812-3456 -> 62812...   (untuk tautan WhatsApp)
export function nomorWa(tel) {
  let d = String(tel).replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  return d;
}

let toastTimer;
export function toast(teks) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = teks;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3000);
}

// Menyalakan bagian header yang dipakai semua halaman admin (nama user, keluar, ganti password).
export function initShell(user) {
  const nama = document.getElementById('nav-user');
  if (nama) { nama.textContent = `${user.nama} (${user.role === 'admin' ? 'Admin' : 'Staf'})`; nama.classList.remove('hidden'); nama.classList.add('sm:inline'); }
  if (user.role === 'admin') document.getElementById('nav-akun')?.classList.remove('hidden');

  document.getElementById('btn-keluar')?.addEventListener('click', async () => {
    try { await api('POST', '/auth/logout'); } catch { /* abaikan */ }
    location.href = '/admin/login';
  });

  const dlg = document.getElementById('dlg-pw');
  const form = document.getElementById('form-pw');
  const err = document.getElementById('pw-error');
  document.getElementById('btn-ganti-pw')?.addEventListener('click', () => { form.reset(); err.classList.add('hidden'); dlg.showModal(); });
  document.getElementById('pw-batal')?.addEventListener('click', () => dlg.close());
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.classList.add('hidden');
    try {
      const r = await api('POST', '/auth/password', {
        lama: document.getElementById('pw-lama').value,
        baru: document.getElementById('pw-baru').value,
      });
      setCsrf(r.csrf);
      dlg.close();
      toast('Password berhasil diganti.');
    } catch (ex) {
      err.textContent = ex.message;
      err.classList.remove('hidden');
    }
  });
}
