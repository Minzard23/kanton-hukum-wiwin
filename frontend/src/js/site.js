// JavaScript untuk semua halaman publik: menu HP + slideshow hero beranda.

// ---------- Menu di HP ----------
const btn = document.getElementById('menu-btn');
const menu = document.getElementById('menu');
if (btn && menu) {
  const tutup = () => {
    menu.classList.add('hidden');
    menu.classList.remove('flex');
    btn.setAttribute('aria-expanded', 'false');
  };
  btn.addEventListener('click', () => {
    const buka = menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !buka);
    menu.classList.toggle('flex', buka);
    btn.setAttribute('aria-expanded', String(buka));
  });
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', tutup));
}

// ---------- Slideshow hero (hanya ada di beranda) ----------
// GANTI FOTO: edit daftar di bawah. Foto ada di folder public/img. Berganti otomatis tiap 5 detik.
const HERO = ['/img/hero-1.jpg', '/img/hero-2.jpg', '/img/hero-3.jpg', '/img/hero-4.jpg', '/img/hero-5.jpg'];
const INTERVAL_MS = 5000;

const slidesEl = document.getElementById('hero-slides');
const dotsEl = document.getElementById('hero-dots');
if (slidesEl && dotsEl && HERO.length) {
  const slides = HERO.map((url) => {
    const i = document.createElement('i');
    i.style.backgroundImage = `url(${url})`;
    slidesEl.appendChild(i);
    return i;
  });
  const dots = HERO.length > 1
    ? HERO.map((_, n) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', `Foto ${n + 1}`);
        dotsEl.appendChild(b);
        return b;
      })
    : [];

  let current = 0;
  let timer;
  const go = (n) => {
    const old = current;
    current = (n + slides.length) % slides.length;
    if (old !== current) {
      slides[old].classList.remove('on');
      slides[old].classList.add('prev');
      setTimeout(() => slides[old].classList.remove('prev'), 2000);
    }
    slides[current].classList.remove('prev');
    slides[current].classList.add('on');
    dots.forEach((d, i) => d.classList.toggle('on', i === current));
  };
  const run = () => {
    clearInterval(timer);
    if (slides.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timer = setInterval(() => go(current + 1), INTERVAL_MS);
    }
  };
  dots.forEach((d, i) => d.addEventListener('click', () => { go(i); run(); }));
  go(0);
  run();
}
