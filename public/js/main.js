// Mobile menu
const btn = document.getElementById('mobileMenuBtn');
const menu = document.getElementById('mobileMenu');
if (btn && menu) {
  btn.addEventListener('click', () => menu.classList.toggle('open'));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.classList.remove('open')));
}

// Lightbox
(function () {
  const items = Array.from(document.querySelectorAll('.gallery-item'));
  const lb = document.getElementById('lightbox');
  if (!items.length || !lb) return;
  const img = document.getElementById('lightboxImg');
  const cap = document.getElementById('lightboxCap');
  const close = document.getElementById('lightboxClose');
  const prev = document.getElementById('lightboxPrev');
  const next = document.getElementById('lightboxNext');
  let index = 0;

  function show(i) {
    index = (i + items.length) % items.length;
    const el = items[index];
    img.src = el.dataset.src;
    img.alt = el.dataset.title || '';
    cap.textContent = el.dataset.title || '';
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
  }
  function hide() {
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    img.src = '';
  }

  items.forEach((el, i) => el.addEventListener('click', () => show(i)));
  close.addEventListener('click', hide);
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  lb.addEventListener('click', (e) => { if (e.target === lb) hide(); });
  document.addEventListener('keydown', (e) => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') hide();
    if (e.key === 'ArrowLeft') show(index + 1); // RTL friendly
    if (e.key === 'ArrowRight') show(index - 1);
  });
})();

// Smooth anchor offset for fixed header
document.querySelectorAll('a[href^="/#"], a[href^="#"]').forEach(a => {
  a.addEventListener('click', function (e) {
    const href = this.getAttribute('href');
    const hash = href.replace(/^\//, '');
    if (!hash.startsWith('#')) return;
    const target = document.querySelector(hash);
    if (!target) return;
    // allow normal on other pages
    if (location.pathname !== '/' && href.startsWith('#')) return;
    e.preventDefault();
    const top = target.getBoundingClientRect().top + window.scrollY - 90;
    window.scrollTo({ top, behavior: 'smooth' });
    history.pushState(null, '', '/' + hash);
  });
});
