/* Lookbook: each image builds in block by block as it scrolls into view.
   Blocks are only laid over images that start below the fold, so the first screen is complete at rest. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const wraps = [...document.querySelectorAll('.look-img')];
  const COLS_DESKTOP = 14, COLS_PHONE = 8;

  function cover(wrap) {
    const r = wrap.getBoundingClientRect(); if (!r.width) return null;
    const cols = innerWidth < 600 ? COLS_PHONE : COLS_DESKTOP, size = r.width / cols, rows = Math.ceil(r.height / size);
    const layer = document.createElement('div'); layer.className = 'tiles-cover'; layer.setAttribute('aria-hidden', 'true');
    layer.style.gridTemplateColumns = `repeat(${cols}, 1fr)`; layer.style.gridAutoRows = `${size}px`;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < cols * rows; i++) {
      const t = document.createElement('i');
      const x = i % cols, y = Math.floor(i / cols);
      // sweep from top-left with noise, so it reads as a scan rather than static
      const sweep = (x / cols) * .45 + (y / rows) * .35, noise = Math.random() * .55;
      t.style.setProperty('--d', `${Math.round((sweep + noise) * 700)}ms`);
      if (Math.random() < .14) t.className = 'ink';      // a few blocks flash dark before clearing
      frag.appendChild(t);
    }
    layer.appendChild(frag); wrap.appendChild(layer);
    return layer;
  }
  function play(layer) {
    if (!layer || layer.dataset.played) return; layer.dataset.played = '1';
    requestAnimationFrame(() => layer.classList.add('go'));
    setTimeout(() => layer.remove(), 1700);
  }
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    const img = e.target.querySelector('img');
    const start = () => play(e.target.querySelector('.tiles-cover'));
    img.complete ? start() : (img.addEventListener('load', start, { once: true }), setTimeout(start, 1500));
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px', threshold: .15 });

  wraps.forEach(w => {
    if (w.getBoundingClientRect().top < innerHeight * .9) return;   // already on screen at load: leave it visible
    if (cover(w)) io.observe(w);
  });
})();
