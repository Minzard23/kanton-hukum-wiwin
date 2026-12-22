import { api, requireLogin } from './api.js';
import { el, toast, initShell, tglWaktu } from './ui.js';

const elDaftar = document.getElementById('daftar');
let me;
let resetId = null;

async function muat() {
  const users = await api('GET', '/users');
  const rows = users.map((u) => {
    const dirinya = u.id === me.id;
    const aksi = el('div', { class: 'flex flex-wrap gap-2' },
      el('button', { type: 'button', class: 'rounded-md border border-garis px-2.5 py-1.5 text-xs font-bold hover:border-hijau hover:text-hijau', onclick: () => bukaReset(u) }, 'Atur ulang password'),
      dirinya ? null : el('button', {
        type: 'button',
        class: 'rounded-md border border-garis px-2.5 py-1.5 text-xs font-bold hover:border-hijau hover:text-hijau',
        onclick: () => ubah(u, { role: u.role === 'admin' ? 'staf' : 'admin' }, u.role === 'admin' ? 'Jadikan staf biasa?' : 'Jadikan admin? Admin bisa mengelola akun dan menghapus data.'),
      }, u.role === 'admin' ? 'Jadikan staf' : 'Jadikan admin'),
      dirinya ? null : el('button', {
        type: 'button',
        class: `rounded-md border px-2.5 py-1.5 text-xs font-bold ${u.aktif ? 'border-[#e8c5c0] text-[#8a2a20] hover:bg-[#f6dedb]' : 'border-hijau text-hijau hover:bg-hijau-muda'}`,
        onclick: () => ubah(u, { aktif: !u.aktif }, u.aktif ? `Nonaktifkan akun ${u.nama}? Akun itu langsung tidak bisa masuk.` : `Aktifkan kembali akun ${u.nama}?`),
      }, u.aktif ? 'Nonaktifkan' : 'Aktifkan'));

    return el('div', { class: `grid gap-2 border-b border-garis px-5 py-4 last:border-b-0 md:grid-cols-[1.3fr_1.3fr_110px_1fr_auto] md:items-center md:gap-4 ${u.aktif ? '' : 'bg-latar opacity-70'}` },
      el('span', {}, el('b', { class: 'block text-[15px] font-bold text-hijau-tua' }, u.nama, dirinya ? el('em', { class: 'ml-2 text-[11px] font-semibold not-italic text-mute' }, '(Anda)') : null)),
      el('span', { class: 'break-all text-sm' }, u.email),
      el('span', {}, el('span', { class: `inline-block rounded-full px-2.5 py-1 text-[11px] font-bold uppercase leading-none tracking-[.06em] ${u.role === 'admin' ? 'bg-hijau text-white' : 'bg-hijau-muda text-hijau'}` }, u.role === 'admin' ? 'Admin' : 'Staf'),
        u.aktif ? null : el('span', { class: 'ml-2 text-[11px] font-bold uppercase text-[#8a2a20]' }, 'Nonaktif')),
      el('span', { class: 'text-[13px] text-mute' }, 'Dibuat ' + tglWaktu(u.created_at)),
      aksi);
  });
  elDaftar.replaceChildren(...rows);
}

async function ubah(u, perubahan, pertanyaan) {
  if (!confirm(pertanyaan)) return;
  try {
    await api('PATCH', '/users/' + u.id, perubahan);
    toast('Perubahan disimpan.');
    muat();
  } catch (ex) { alert(ex.message); }
}

// ----- tambah akun -----
const dlgTambah = document.getElementById('dlg-tambah');
const formTambah = document.getElementById('form-tambah');
const errTambah = document.getElementById('t-error');
document.getElementById('btn-tambah').addEventListener('click', () => { formTambah.reset(); errTambah.classList.add('hidden'); dlgTambah.showModal(); });
document.getElementById('t-batal').addEventListener('click', () => dlgTambah.close());
formTambah.addEventListener('submit', async (e) => {
  e.preventDefault();
  errTambah.classList.add('hidden');
  try {
    await api('POST', '/users', {
      nama: document.getElementById('t-nama').value,
      email: document.getElementById('t-email').value,
      password: document.getElementById('t-pw').value,
      role: document.getElementById('t-role').value,
    });
    dlgTambah.close();
    toast('Akun dibuat.');
    muat();
  } catch (ex) { errTambah.textContent = ex.message; errTambah.classList.remove('hidden'); }
});

// ----- atur ulang password orang lain -----
const dlgReset = document.getElementById('dlg-reset');
const formReset = document.getElementById('form-reset');
const errReset = document.getElementById('r-error');
function bukaReset(u) {
  resetId = u.id;
  formReset.reset();
  errReset.classList.add('hidden');
  document.getElementById('r-untuk').textContent = `${u.nama} (${u.email})`;
  dlgReset.showModal();
}
document.getElementById('r-batal').addEventListener('click', () => dlgReset.close());
formReset.addEventListener('submit', async (e) => {
  e.preventDefault();
  errReset.classList.add('hidden');
  try {
    await api('PATCH', '/users/' + resetId, { password: document.getElementById('r-pw').value });
    dlgReset.close();
    toast('Password diganti.');
    // Kalau yang diganti password sendiri, sesi ini sudah tidak berlaku -> login ulang
    if (resetId === me.id) setTimeout(() => { location.href = '/admin/login'; }, 800);
  } catch (ex) { errReset.textContent = ex.message; errReset.classList.remove('hidden'); }
});

(async () => {
  me = await requireLogin();
  if (me.role !== 'admin') { location.replace('/admin/'); return; }
  initShell(me);
  await muat();
})();
