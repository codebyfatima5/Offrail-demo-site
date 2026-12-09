/* Try it on: the model stands in the middle; the pieces either side hang faded on their hangers.
   Next/previous flies that piece onto the model and the photo changes underneath it. */
(() => {
  const root = document.getElementById('tryon'); if (!root) return;
  const items = OFFRAIL.items, N = items.length, IMG = OFFRAIL.img;
  const $ = s => root.querySelector(s);
  const frame = $('.to-model'), A = $('.to-model .m-a'), B = $('.to-model .m-b');
  const gPrev = $('.to-ghost.prev'), gNext = $('.to-ghost.next');
  const elN = $('#to-n'), elName = $('#to-name'), elColour = $('#to-colour'), elPrice = $('#to-price'), elShop = $('#to-shop');
  const sides = [...root.querySelectorAll('.seg-btn[data-side]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const model = (it, s) => `${IMG}model-${it.key}-${s}.webp?v=${OFFRAIL.v}`;
  const hanger = (it, s) => `${IMG}${it.key}-${s}.webp?v=${OFFRAIL.v}`;
  const pad2 = n => String(n).padStart(2, '0');

  let idx = 0, side = 'front', busy = false, front = A, back = B;   // the chosen side stays as you move through the pieces

  // where a hanger image must sit so the garment lands on the model's shoulders (measured from the photos)
  const NECK_Y = .205, GARMENT_W = .41, COLLAR = 165 / 860, ASPECT = 860 / 720;

  function copy() {
    const it = items[idx];
    elN.textContent = pad2(idx + 1); elName.textContent = it.name; elColour.textContent = it.colour;
    elPrice.textContent = `£${it.price}`; elShop.href = OFFRAIL.url(it);
    elShop.setAttribute('aria-label', `Shop the ${OFFRAIL.label(it)}`);
    sides.forEach(b => b.setAttribute('aria-pressed', b.dataset.side === side));
  }
  function labelPhoto() { const it = items[idx]; front.alt = `Model wearing the ${OFFRAIL.label(it)}, ${side === 'back' ? 'from behind' : 'from the front'}`; back.alt = ''; }
  function ghosts() {
    const p = items[(idx - 1 + N) % N], n = items[(idx + 1) % N];
    gPrev.querySelector('img').src = hanger(p, side); gPrev.setAttribute('aria-label', `Try on the ${OFFRAIL.label(p)}`);
    gNext.querySelector('img').src = hanger(n, side); gNext.setAttribute('aria-label', `Try on the ${OFFRAIL.label(n)}`);
  }
  // one swap at a time, and each swap finishes exactly once (load event and fallback timer can both fire)
  function swapPhoto(src, ms) {
    return new Promise(res => {
      const incoming = back, outgoing = front;
      let done = false;
      const show = () => {
        if (done) return; done = true;
        incoming.onload = incoming.onerror = null;
        incoming.style.transition = `opacity ${ms}ms ease`; incoming.style.zIndex = 3; incoming.style.opacity = '1';
        setTimeout(() => {
          outgoing.style.transition = 'none'; outgoing.style.opacity = '0';
          incoming.style.zIndex = 2; outgoing.style.zIndex = 1;
          front = incoming; back = outgoing;
          res();
        }, ms);
      };
      incoming.style.transition = 'none'; incoming.style.opacity = '0';
      incoming.onload = incoming.onerror = null;
      incoming.src = src;
      if (incoming.complete && incoming.naturalWidth) show();
      else {
        incoming.onload = show; incoming.onerror = show;
        if (incoming.decode) incoming.decode().then(show, () => {});
        setTimeout(show, 1500);
      }
    });
  }
  function fly(fromEl, it, s) {
    if (reduced.matches) return Promise.resolve();
    const fr = fromEl.querySelector('img').getBoundingClientRect(), mr = frame.getBoundingClientRect();
    const w = mr.width * GARMENT_W, h = w * ASPECT;
    const tx = mr.left + mr.width / 2 - w / 2, ty = mr.top + mr.height * NECK_Y - h * COLLAR;
    const img = new Image(); img.src = hanger(it, s); img.className = 'to-fly'; img.alt = '';
    Object.assign(img.style, { left: `${tx}px`, top: `${ty}px`, width: `${w}px`, height: `${h}px` });
    document.body.appendChild(img);
    const sx = fr.width / w, dx = fr.left - tx, dy = fr.top - ty;
    const anim = img.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${sx}) rotate(${dx > 0 ? 6 : -6}deg)`, opacity: .55 },
      { transform: `translate(${dx * .25}px,${dy * .25}px) scale(${1 + (sx - 1) * .25}) rotate(${dx > 0 ? -3 : 3}deg)`, opacity: 1, offset: .6 },
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 0 },
    ], { duration: 720, easing: 'cubic-bezier(.3,.7,.2,1)' });
    return anim.finished.then(() => img.remove(), () => img.remove());
  }
  async function go(dir) {
    if (busy) return; busy = true;
    const from = dir > 0 ? gNext : gPrev;
    idx = (idx + dir + N) % N;
    const it = items[idx];
    from.classList.add('is-leaving');
    const f = fly(from, it, side);
    await new Promise(r => setTimeout(r, reduced.matches ? 0 : 380));
    copy();
    await Promise.all([swapPhoto(model(it, side), reduced.matches ? 120 : 360), f]);
    labelPhoto();
    ghosts(); from.classList.remove('is-leaving');
    busy = false;
  }
  async function turn(s) {
    if (busy || s === side) return; busy = true; side = s; copy();
    frame.classList.add('is-turning');
    await swapPhoto(model(items[idx], side), reduced.matches ? 120 : 420); labelPhoto(); ghosts();
    frame.classList.remove('is-turning'); busy = false;
  }

  gPrev.addEventListener('click', () => go(-1));
  gNext.addEventListener('click', () => go(1));
  $('#to-prev').addEventListener('click', () => go(-1));
  $('#to-next').addEventListener('click', () => go(1));
  sides.forEach(b => b.addEventListener('click', () => turn(b.dataset.side)));
  root.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  // swipe on the photo
  let sx = null, sy = 0;
  frame.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
  frame.addEventListener('pointerup', e => {
    if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  });
  frame.addEventListener('pointercancel', () => { sx = null; });

  // warm the cache once the section is close
  const warm = () => items.forEach(it => ['front', 'back'].forEach(s => { const i = new Image(); i.src = model(it, s); }));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { warm(); io.disconnect(); } }, { rootMargin: '600px' });
    io.observe(root);
  } else warm();

  copy(); ghosts();
})();
