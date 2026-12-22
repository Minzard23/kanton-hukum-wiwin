// Mode kerja: otomatis membangun ulang saat file di src/ atau public/ berubah.
// Jalankan:  npm run dev    (backend tetap dijalankan di terminal lain: cd ../backend && npm run dev)
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { build } = require('../build');

const root = path.join(__dirname, '..');
const bin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'tailwindcss.cmd' : 'tailwindcss');

function safeBuild() {
  try { build(); } catch (e) { console.error('[build] GAGAL:', e.message); }
}

safeBuild();

// Tailwind memantau class yang dipakai di HTML dan menulis ulang css/style.css
const tw = spawn(bin, ['-i', 'src/css/tailwind.css', '-o', 'dist/css/style.css', '--watch'], {
  cwd: root, stdio: 'inherit', shell: process.platform === 'win32',
});

let timer;
for (const dir of ['src', 'public']) {
  fs.watch(path.join(root, dir), { recursive: true }, (evt, name) => {
    if (name && name.endsWith('.css')) return;
    clearTimeout(timer);
    timer = setTimeout(safeBuild, 150);
  });
}

process.on('SIGINT', () => { tw.kill(); process.exit(0); });
console.log('[dev] memantau perubahan di src/ dan public/ ... (Ctrl+C untuk berhenti)');
