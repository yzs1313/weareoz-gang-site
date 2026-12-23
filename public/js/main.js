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

// Live Kick alert: shows a server-style notice when a registered streamer goes live,
// and removes it automatically as soon as they stop streaming.
(function () {
  const mount = document.getElementById('liveAlertMount');
  if (!mount) return;

  const labels = {
    now: mount.dataset.liveNow || 'LIVE NOW',
    watch: mount.dataset.liveWatch || 'Watch stream',
    viewers: mount.dataset.liveViewers || 'viewers',
    more: mount.dataset.liveMore || 'more live',
    streaming: mount.dataset.liveStreaming || 'is live now on Kick'
  };

  let liveList = [];
  let current = 0;
  let cycleTimer = null;

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function updateCards() {
    const byHandle = new Map(liveList.map(s => [String(s.handle || '').toLowerCase(), s]));
    document.querySelectorAll('.stream-card[data-handle]').forEach(card => {
      const info = byHandle.get(card.dataset.handle.toLowerCase());
      card.classList.toggle('is-live', !!info);
      let badge = card.querySelector('.stream-now-badge');
      if (!info) {
        if (badge) badge.remove();
        return;
      }
      if (!badge) {
        badge = make('div', 'stream-now-badge');
        badge.appendChild(make('span', 'live-dot'));
        badge.appendChild(make('span', '', labels.now));
        const media = card.querySelector('.stream-media');
        if (media) media.appendChild(badge);
      }
    });
  }

  function render() {
    if (cycleTimer) { clearInterval(cycleTimer); cycleTimer = null; }
    mount.textContent = '';
    document.body.classList.toggle('has-live-alert', liveList.length > 0);
    updateCards();
    if (!liveList.length) return; // alert removed when nobody is live

    if (current >= liveList.length) current = 0;
    const s = liveList[current];

    const box = make('div', 'live-alert');
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    const inner = make('div', 'container live-alert-inner');

    const tag = make('div', 'live-alert-tag');
    tag.appendChild(make('span', 'live-dot'));
    tag.appendChild(make('span', '', labels.now));
    inner.appendChild(tag);

    const info = make('div', 'live-alert-info');
    info.appendChild(make('strong', 'live-alert-name', s.name));
    info.appendChild(make('span', 'live-alert-text',
      labels.streaming + (s.title ? ' — ' + s.title : '')));
    inner.appendChild(info);

    const side = make('div', 'live-alert-side');
    if (liveList.length > 1) side.appendChild(make('span', 'live-alert-count', '+' + (liveList.length - 1) + ' ' + labels.more));
    if (s.viewers) side.appendChild(make('span', 'live-alert-viewers', s.viewers + ' ' + labels.viewers));
    const cta = make('a', 'live-alert-cta', labels.watch + ' ↗');
    cta.href = s.url || ('https://kick.com/' + s.handle);
    cta.target = '_blank';
    cta.rel = 'noopener';
    side.appendChild(cta);
    inner.appendChild(side);

    box.appendChild(inner);
    mount.appendChild(box);

    if (liveList.length > 1) {
      cycleTimer = setInterval(() => { current = (current + 1) % liveList.length; render(); }, 6000);
    }
  }

  async function poll() {
    try {
      const res = await fetch('/api/live', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const next = Array.isArray(data.live) ? data.live : [];
      const sig = list => JSON.stringify(list.map(s => [s.handle, s.name, s.title, s.viewers]));
      if (sig(next) !== sig(liveList)) {
        liveList = next;
        render();
      }
    } catch (e) { /* keep last known state */ }
  }

  poll();
  setInterval(poll, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
})();

