/* Product page: the garment hangs in the stage. Move across it and it swings; grab it and swing it; flip front/back; close-ups. */
(() => {
  const it = OFFRAIL.bySlug(document.body.dataset.slug); if (!it) return;
  const $ = s => document.querySelector(s);
  const stage = $('#pd-stage'), swing = $('#pd-swing'), turn = $('#pd-turn'), zoom = $('#pd-zoom'), worn = $('#pd-worn'), hint = $('#pd-hint');
  let current = it.rail, isWorn = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* pendulum */
  const s = { th: 0, om: 0, drive: 0, running: false, last: 0, grab: null };
  const K = 120, DAMP_FREE = 3.2, DAMP_HELD = 9, COUPLE = .028, MAX = 28;
  function kick() { if (s.running || reduced.matches) return; s.running = true; s.last = performance.now(); requestAnimationFrame(step); }
  function step(t) {
    const dt = Math.min(.032, (t - s.last) / 1000) || .016; s.last = t;
    s.drive *= s.grab ? .8 : .7;
    s.om += (K * (s.drive - s.th) - (s.grab ? DAMP_HELD : DAMP_FREE) * s.om) * dt; s.th += s.om * dt;
    swing.style.transform = `rotate(${s.th.toFixed(3)}deg)`;
    if (s.grab || Math.abs(s.th) > .05 || Math.abs(s.om) > .3 || Math.abs(s.drive) > .05) requestAnimationFrame(step);
    else { s.running = false; swing.style.transform = ''; }
  }
  let lx = 0, lt = 0;
  stage.addEventListener('pointermove', e => {
    if (isWorn) return;
    const now = performance.now(), dt = Math.max(8, now - lt) / 1000, vx = lt ? (e.clientX - lx) / dt : 0; lx = e.clientX; lt = now;
    const k = s.grab ? COUPLE * 1.8 : COUPLE * .35;
    s.drive = clamp(-vx * k, -MAX, MAX); kick();
  });
  stage.addEventListener('pointerleave', () => { lt = 0; });
  stage.addEventListener('pointerdown', e => {
    if (isWorn || e.target.closest('button') || !zoom.hidden) return;
    s.grab = { id: e.pointerId }; stage.classList.add('is-held'); try { stage.setPointerCapture(e.pointerId); } catch (_) {} kick();
  });
  const letGo = () => { if (!s.grab) return; s.grab = null; stage.classList.remove('is-held'); };
  stage.addEventListener('pointerup', letGo); stage.addEventListener('pointercancel', letGo);

  /* front / back */
  const segs = [...document.querySelectorAll('.seg-btn[data-side]')];
  function side(sd) {
    segs.forEach(b => b.classList.toggle('is-on', b.dataset.side === sd));
    turn.classList.toggle('is-flipped', sd !== it.rail);
    current = sd; worn.dataset.side = sd;
    hideZoom();
  }
  segs.forEach(b => b.addEventListener('click', () => { if (!b.classList.contains('is-on') && !isWorn) { s.om += b.dataset.side === 'back' ? -70 : 70; kick(); } side(b.dataset.side); }));

  /* on the hanger / worn */
  const views = [...document.querySelectorAll('.seg-btn[data-view]')];
  function view(v) {
    isWorn = v === 'worn';
    views.forEach(b => b.classList.toggle('is-on', b.dataset.view === v));
    stage.classList.toggle('is-worn', isWorn); hideZoom();
    hint.textContent = isWorn ? 'Worn' : 'Grab it Â· swing it';
    stage.setAttribute('aria-label', isWorn ? `Model wearing the ${OFFRAIL.label(it)}` : `${OFFRAIL.label(it)} on its hanger. Move across it to swing it.`);
  }
  views.forEach(b => b.addEventListener('click', () => view(b.dataset.view)));

  /* close-ups */
  const thumbs = [...document.querySelectorAll('.thumb')];
  function showZoom(b) { zoom.src = b.dataset.src; zoom.hidden = false; stage.classList.add('is-zoom'); thumbs.forEach(t => t.classList.toggle('is-on', t === b)); }
  function hideZoom() { zoom.hidden = true; stage.classList.remove('is-zoom'); thumbs.forEach(t => t.classList.remove('is-on')); }
  thumbs.forEach(b => b.addEventListener('click', () => b.classList.contains('is-on') ? hideZoom() : showZoom(b)));
  zoom.addEventListener('click', hideZoom);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideZoom(); });

  /* size + bag */
  let size = null;
  const cta = $('#pd-cta'), sizes = $('#pd-sizes');
  const label = () => size ? `Add to bag Â· ${size} Â· Â£${it.price}` : 'Select a size';
  sizes.addEventListener('click', e => {
    const b = e.target.closest('.size'); if (!b) return; size = b.dataset.size;
    [...sizes.children].forEach(c => { const on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-checked', on); });
    cta.disabled = false; cta.classList.add('ready'); cta.textContent = label();
    document.querySelectorAll('.sg-table tr').forEach(r => r.classList.toggle('is-on', r.dataset.size === size));
  });
  cta.addEventListener('click', () => {
    if (!size) return;
    Bag.add(it.slug, size); toast(`Added Â· ${OFFRAIL.label(it)} Â· ${size}`);
    s.om += 120; kick();
    cta.textContent = 'In your bag âœ“'; setTimeout(() => { cta.textContent = label(); }, 1600);
  });
})();