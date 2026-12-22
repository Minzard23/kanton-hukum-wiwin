import { api, requireLogin } from './api.js';
import { el, badge, STATUS, tglWaktu, tglSaja, nomorWa, toast, initShell } from './ui.js';

const state = { status: '', q: '', page: 1 };
let user;

const elDaftar = document.getElementById('daftar');
const elHalaman = document.getElementById('halaman');
const elStats = document.getElementById('stats');
const dlg = document.getElementById('dlg-detail');
const detailIsi = document.getElementById('detail-isi');

async function muatStats() {
  const s = await api('GET', '/konsultasi/stats');
  const items = [['', 'Semua', s.total], ...Object.entries(STATUS).map(([k, v]) => [k, v.label, s[k]])];
  elStats.replaceChildren(...items.map(([k, label, n]) =>
    el('button', {
      type: 'button',
      class: `rounded-xl border bg-white px-4 py-3 text-left transition hover:border-hijau ${state.status === k ? 'border-hijau shadow-[0_0_0_2px_#0b5d41]' : 'border-garis'}`,
      onclick: () => { state.status = k; state.page = 1; document.getElementById('filter-status').value = k; muat(); },
    },
      el('b', { class: 'block text-[26px] font-extrabold leading-none text-hijau-tua' }, n),
      el('span', { class: 'mt-1.5 block text-xs font-bold uppercase tracking-[.08em] text-mute' }, label))));
}

function barisKosong(teks) {
  return el('div', { class: 'px-6 py-14 text-center text-sm text-mute' }, teks);
}

async function muat() {
  const qs = new URLSearchParams({ page: state.page, limit: 15 });
  if (state.status) qs.set('status', state.status);
  if (state.q) qs.set('q', state.q);
  const [r] = await Promise.all([api('GET', '/konsultasi?' + qs), muatStats()]);

  if (!r.data.length) {
    elDaftar.replaceChildren(barisKosong(state.q || state.status ? 'Tidak ada data yang cocok.' : 'Belum ada permintaan konsultasi yang masuk.'));
  } else {
    const head = el('div', { class: 'hidden border-b border-garis bg-latar px-5 py-3 text-[11px] font-bold uppercase tracking-[.1em] text-mute md:grid md:grid-cols-[1.4fr_1fr_1fr_1fr_120px] md:gap-4' },
      el('span', {}, 'Nama'), el('span', {}, 'Layanan'), el('span', {}, 'Tanggal diminta'), el('span', {}, 'Masuk'), el('span', {}, 'Status'));
    const rows = r.data.map((k) =>
      el('button', {
        type: 'button',
        class: 'grid w-full gap-1 border-b border-garis px-5 py-4 text-left last:border-b-0 hover:bg-hijau-muda/50 md:grid-cols-[1.4fr_1fr_1fr_1fr_120px] md:items-center md:gap-4',
        onclick: () => bukaDetail(k.id),
      },
        el('span', {}, el('b', { class: 'block text-[15px] font-bold text-hijau-tua' }, k.nama), el('small', { class: 'text-xs text-mute' }, k.telepon)),
        el('span', { class: 'text-sm' }, k.layanan),
        el('span', { class: 'text-sm' }, new Date(k.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })),
        el('span', { class: 'text-[13px] text-mute' }, tglWaktu(k.created_at)),
        el('span', {}, badge(k.status))));
    elDaftar.replaceChildren(head, ...rows);
  }

  const info = el('span', {}, `${r.total} data · halaman ${r.page} dari ${r.pages}`);
  const prev = el('button', { type: 'button', class: 'btn btn-garis-hijau !px-4 !py-2.5 !text-xs', disabled: r.page <= 1, onclick: () => { state.page -= 1; muat(); } }, '← Sebelumnya');
  const next = el('button', { type: 'button', class: 'btn btn-garis-hijau !px-4 !py-2.5 !text-xs', disabled: r.page >= r.pages, onclick: () => { state.page += 1; muat(); } }, 'Berikutnya →');
  prev.classList.toggle('opacity-40', r.page <= 1);
  next.classList.toggle('opacity-40', r.page >= r.pages);
  elHalaman.replaceChildren(info, el('div', { class: 'flex gap-2' }, prev, next));
}

function baris(label, isi) {
  return el('div', {}, el('div', { class: 'text-[11px] font-bold uppercase tracking-[.12em] text-mute' }, label), el('div', { class: 'mt-1 text-[15px] font-semibold text-ink' }, isi));
}

async function bukaDetail(id) {
  const k = await api('GET', '/konsultasi/' + id);

  const selStatus = el('select', { class: 'isian', id: 'd-status' },
    Object.entries(STATUS).map(([v, s]) => el('option', { value: v, selected: v === k.status }, s.label)));
  const txtCatatan = el('textarea', { class: 'isian min-h-[110px] resize-y', id: 'd-catatan', maxlength: 2000, placeholder: 'Catatan internal (tidak terlihat oleh klien)' }, k.catatan);
  txtCatatan.value = k.catatan;
  const err = el('div', { class: 'hidden text-[13px] font-semibold text-[#b3261e]', role: 'alert' });

  const simpan = el('button', { type: 'button', class: 'btn btn-hijau !px-5 !py-3' }, 'Simpan');
  simpan.addEventListener('click', async () => {
    err.classList.add('hidden');
    simpan.disabled = true;
    try {
      await api('PATCH', '/konsultasi/' + id, { status: selStatus.value, catatan: txtCatatan.value });
      dlg.close();
      toast('Perubahan disimpan.');
      muat();
    } catch (ex) {
      err.textContent = ex.message;
      err.classList.remove('hidden');
    } finally { simpan.disabled = false; }
  });

  const hapus = user.role === 'admin'
    ? el('button', {
        type: 'button',
        class: 'mr-auto text-[13px] font-bold text-[#b3261e] hover:underline',
        onclick: async () => {
          if (!confirm(`Hapus data "${k.nama}" secara permanen? Tindakan ini tidak bisa dibatalkan.`)) return;
          try { await api('DELETE', '/konsultasi/' + id); dlg.close(); toast('Data dihapus.'); muat(); }
          catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
        },
      }, 'Hapus data')
    : null;

  const pesanWa = `Selamat siang ${k.nama}, kami dari Kantor Hukum Wiwin, S.H., M.H. & Rekan menindaklanjuti permintaan konsultasi Anda untuk layanan ${k.layanan}.`;

  detailIsi.replaceChildren(
    el('div', { class: 'flex items-start justify-between gap-4' },
      el('div', {}, el('h2', { class: 'text-[22px] font-extrabold' }, k.nama), el('div', { class: 'mt-2' }, badge(k.status))),
      el('button', { type: 'button', 'aria-label': 'Tutup', class: 'text-2xl leading-none text-mute hover:text-ink', onclick: () => dlg.close() }, '×')),
    el('div', { class: 'mt-5 grid gap-4 sm:grid-cols-2' },
      baris('No. Handphone', el('a', { class: 'text-hijau hover:underline', href: 'tel:+' + nomorWa(k.telepon) }, k.telepon)),
      baris('Layanan', k.layanan),
      baris('Tanggal konsultasi diminta', tglSaja(k.tanggal)),
      baris('Masuk pada', tglWaktu(k.created_at))),
    el('div', { class: 'mt-5' },
      el('div', { class: 'text-[11px] font-bold uppercase tracking-[.12em] text-mute' }, 'Deskripsi permasalahan'),
      el('p', { class: 'mt-1.5 whitespace-pre-wrap rounded-lg bg-latar px-4 py-3 text-[15px] leading-relaxed' }, k.deskripsi)),
    el('a', { class: 'btn btn-oranye mt-5 !py-3', target: '_blank', rel: 'noopener', href: `https://wa.me/${nomorWa(k.telepon)}?text=${encodeURIComponent(pesanWa)}` }, 'Hubungi via WhatsApp'),
    el('hr', { class: 'my-6 border-garis' }),
    el('div', { class: 'grid gap-4' },
      el('div', {}, el('label', { class: 'label', for: 'd-status' }, 'Status'), selStatus),
      el('div', {}, el('label', { class: 'label', for: 'd-catatan' }, 'Catatan internal'), txtCatatan),
      k.ditangani_nama ? el('p', { class: 'text-xs text-mute' }, `Terakhir diperbarui oleh ${k.ditangani_nama}, ${tglWaktu(k.updated_at)}`) : null,
      err),
    el('div', { class: 'mt-5 flex items-center justify-end gap-3' },
      hapus,
      el('button', { type: 'button', class: 'btn btn-garis-hijau !px-5 !py-3', onclick: () => dlg.close() }, 'Tutup'),
      simpan));
  dlg.showModal();
}

// ---------- mulai ----------
let timerCari;
document.getElementById('cari').addEventListener('input', (e) => {
  clearTimeout(timerCari);
  timerCari = setTimeout(() => { state.q = e.target.value.trim(); state.page = 1; muat(); }, 300);
});
document.getElementById('filter-status').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; muat(); });

(async () => {
  user = await requireLogin();
  initShell(user);
  await muat();
})();
