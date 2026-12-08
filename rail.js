(() => {
  const P = {
    driftDesktop:34, driftTouch:26,          // px/s the rail moves on its own
    resumeAfterMs:1400,                       // idle time after an interaction before it moves again
    friction:4,                               // fling decay per second
    restAngle:58, restAngleTouch:46, dragThreshold:8, longPressMs:320, liftScale:1.06, followLag:.30,
    stiffness:140, dampingDrag:11, dampingFree:5.5, velocityCoupling:.03, maxTilt:32, dropRadius:100, hotScale:.7,
    swayGain:.014, swayMax:10, swayStiffness:70, swayDamping:8,
  };
  const A = OFFRAIL.img;
  const items = OFFRAIL.items.map(it => ({ ...it, details: it.closeups, label: OFFRAIL.label(it) }));
  const other = s => s === 'front' ? 'back' : 'front';
  const N = items.length;

  const root = document.documentElement, body = document.body;
  const $ = s => document.querySelector(s);
  const rail = $('#rail'), track = $('#track'), railWrap = $('.rail-wrap');
  const caption = $('#caption'), capName = $('#cap-name'), capHint = $('#cap-hint');
  const zone = $('#zone'), sheet = $('#sheet'), stage = $('#stage'), zoom = $('#zoom');
  const bagbtn = $('#bagbtn'), introHint = $('#intro-hint');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad2 = n => String(n).padStart(2, '0');
  const isTouch = () => matchMedia('(hover: none)').matches;
  if (isTouch()) root.dataset.input = 'touch';

  /* ---------- geometry: S identical sets of the drop, looped ---------- */
  let W = 270, H = 322, PITCH = 104, SETW = 624, S = 3, VW = 0, BASE = 0;
  let hangs = [];            // every DOM copy, global index gi; item = gi % N
  let offset = 0;            // 0..SETW, how far the rail has travelled
  const itemOf = gi => gi % N;

  function build() {
    track.querySelectorAll('.hang').forEach(h => h.remove());
    hangs = [];
    for (let gi = 0; gi < N * S; gi++) {
      const it = items[itemOf(gi)];
      const el = document.createElement('div');
      el.className = 'hang';
      el.style.setProperty('--i', gi);
      el.style.setProperty('--k', (0.82 + ((gi * 7) % 5) * 0.09).toFixed(3));
      const a = `${A}${it.key}-${it.rail}.webp?v=${OFFRAIL.v}`, b = `${A}${it.key}-${other(it.rail)}.webp?v=${OFFRAIL.v}`;
      el.innerHTML = `<button class="garment" type="button" tabindex="-1" aria-label="${it.label}" data-g="${gi}"><div class="swing"><div class="turn">
        <img class="face front" src="${a}" alt="" draggable="false" decoding="async">
        <img class="face back" src="${b}" alt="" draggable="false" decoding="async" loading="lazy"></div></div></button>`;
      track.appendChild(el);
      hangs.push(el);
    }
    setRoving(Math.floor(S / 2) * N);
  }
  function size() {
    const narrow = innerWidth < 600, wide = innerWidth > 1100;
    W = narrow ? 200 : wide ? 300 : 270; H = Math.round(W * 860 / 720); PITCH = narrow ? 76 : wide ? 118 : 104;
    SETW = N * PITCH; VW = rail.clientWidth;
    BASE = -W;                                          // left edge of the first set, off-screen
    const needS = Math.max(3, Math.ceil((VW + 2 * W) / SETW) + 2);
    root.style.setProperty('--w', W + 'px'); root.style.setProperty('--h', H + 'px');
    root.style.setProperty('--pitch', PITCH + 'px'); root.style.setProperty('--pad', '0px');
    root.style.setProperty('--push-r', Math.round(W * .26) + 'px'); root.style.setProperty('--push-l', Math.round(W * .09) + 'px');
    root.style.setProperty('--top', Math.round(32.5 - H * 30 / 860) + 'px');
    if (needS !== S || !hangs.length) { S = needS; build(); frontIdx = -1; }
    track.style.width = (S * SETW) + 'px';
    applyTransform();
  }
  const screenX = gi => BASE - offset + gi * PITCH + PITCH / 2;   // hook position inside the viewport
  // snap to whole device pixels: thin outline prints shimmer when they are resampled at a new sub-pixel offset every frame
  let lastX = null;
  function applyTransform() {
    const dpr = window.devicePixelRatio || 1, x = Math.round((BASE - offset) * dpr) / dpr;
    if (x === lastX) return; lastX = x;
    track.style.transform = `translate3d(${x}px,0,0)`;
  }
  function snapClasses(fn) { track.classList.add('snap'); fn(); void track.offsetWidth; requestAnimationFrame(() => track.classList.remove('snap')); }
  function wrap() {
    let shift = 0;
    while (offset >= SETW) { offset -= SETW; shift -= N; }
    while (offset < 0) { offset += SETW; shift += N; }
    if (!shift) return;
    // the copy now sitting in each spot is `shift` indices away: hand the state over without animating
    snapClasses(() => {
      if (frontIdx >= 0) { const f = frontIdx + shift; frontIdx = -1; setFront(f >= 0 && f < hangs.length ? f : -1, !isTouch(), true); }
      setRoving(clamp(roving + shift, 0, hangs.length - 1), false);
    });
  }
  function centreOn(item) {   // move the rail so a copy of `item` is centred; returns that copy
    let best = -1;
    for (let gi = item; gi < hangs.length; gi += N) {
      const o = BASE + gi * PITCH + PITCH / 2 - VW / 2;
      if (o >= 0 && o < SETW) { best = gi; offset = o; break; }
    }
    if (best < 0) { best = Math.floor(S / 2) * N + item; offset = clamp(BASE + best * PITCH + PITCH / 2 - VW / 2, 0, SETW - .01); }
    applyTransform(); return best;
  }

  /* ---------- turned state ---------- */
  let frontIdx = -1;
  function setFront(i, push = true, silent = false) {
    if (i === frontIdx) return;
    hangs.forEach((h, j) => {
      h.classList.toggle('is-front', j === i);
      h.classList.toggle('is-after', push && i >= 0 && j > i);
      h.classList.toggle('is-before', push && i >= 0 && j < i);
    });
    if (i >= 0 && !silent && !reduced.matches) { const sw = hangs[i].querySelector('.swing'); sw.classList.remove('nudge'); void sw.offsetWidth; sw.classList.add('nudge'); }
    frontIdx = i; renderCaption();
  }
  const hint = () => isTouch() ? 'Tap to open Â· Hold to lift' : 'Click to open Â· Drag down to bag it';
  function renderCaption() {
    if (frontIdx < 0 || g.phase !== 'idle') { caption.classList.remove('is-on'); return; }
    const it = items[itemOf(frontIdx)];
    capName.textContent = it.name; capHint.textContent = `${it.colour} Â· Â£${it.price} Â· ${hint()}`;
    caption.classList.add('is-on');
  }
  $('#cap-explore').addEventListener('click', () => { if (frontIdx >= 0) openSheet(frontIdx, false); });

  function nearestCentre() {
    let best = -1, bd = 1e9;
    for (let gi = 0; gi < hangs.length; gi++) { const d = Math.abs(screenX(gi) - VW / 2); if (d < bd) { bd = d; best = gi; } }
    return best;
  }

  /* ---------- roving focus: one garment is tabbable ---------- */
  let roving = 0;
  function setRoving(gi, focus) {
    hangs.forEach((h, j) => h.querySelector('.garment').tabIndex = j === gi ? 0 : -1);
    roving = gi; if (focus) hangs[gi].querySelector('.garment').focus({ preventScroll: true });
  }

  /* ---------- motion: drift, flings, pauses ---------- */
  let speed = 0, fling = 0, panning = false, hoverRail = false, holdUntil = 0, focusInRail = false, lastFrame = performance.now(), prevOffset = 0;
  const sway = { a: 0, w: 0, shown: 0 };
  const hold = (ms = P.resumeAfterMs) => { holdUntil = Math.max(holdUntil, performance.now() + ms); };
  function paused(now) {
    return reduced.matches || hoverRail || panning || focusInRail || g.phase !== 'idle' || sh.open || now < holdUntil || document.hidden || !!press;
  }
  function frame(now) {
    const dt = Math.min(.05, (now - lastFrame) / 1000) || .016; lastFrame = now;
    const target = paused(now) ? 0 : (isTouch() ? P.driftTouch : P.driftDesktop);
    speed += (target - speed) * Math.min(1, dt * (target ? 1.6 : 6));
    if (Math.abs(speed) < .05 && !target) speed = 0;
    if (!panning && Math.abs(fling) > 2) { offset += fling * dt; fling *= Math.exp(-P.friction * dt); } else if (!panning) fling = 0;
    offset += speed * dt;
    wrap();
    applyTransform();
    // swipes and flings swing the hangers; the slow drift alone leaves them hanging still
    prevOffset = offset;
    const v = panning ? (press ? press.vx : 0) : (Math.abs(fling) > 2 ? fling : 0);
    if (!reduced.matches) {
      const drive = clamp(v * P.swayGain, -P.swayMax, P.swayMax);
      sway.w += (P.swayStiffness * (drive - sway.a) - P.swayDamping * sway.w) * dt; sway.a += sway.w * dt;
      if (!drive && Math.abs(sway.a) < .03 && Math.abs(sway.w) < .1) { sway.a = 0; sway.w = 0; }
      const q = Math.round(sway.a * 20) / 20;                     // 0.05Â° steps, and only write when it changes
      if (q !== sway.shown) { sway.shown = q; track.style.setProperty('--sway', q + 'deg'); }
    }
    if (isTouch() && g.phase === 'idle' && !sh.open) { const n = nearestCentre(); if (n !== frontIdx) setFront(n, false); }
    requestAnimationFrame(frame);
  }

  railWrap.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hoverRail = true; });
  railWrap.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hoverRail = false; hold(500); } });
  rail.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;     // vertical wheel keeps scrolling the page
    offset += e.deltaX; fling = 0; hold(); e.preventDefault();
  }, { passive: false });
  $('#edge-l').addEventListener('click', () => { fling = -PITCH * 2 * P.friction; hold(); });
  $('#edge-r').addEventListener('click', () => { fling = PITCH * 2 * P.friction; hold(); });

  /* ---------- hover + keyboard ---------- */
  track.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || g.phase !== 'idle' || panning) return;
    const b = e.target.closest('.garment'); if (b) setFront(+b.dataset.g);
  });
  track.addEventListener('pointerout', e => {
    if (e.pointerType !== 'mouse' || g.phase !== 'idle') return;
    const b = e.target.closest('.garment'); if (b && !b.contains(e.relatedTarget) && frontIdx === +b.dataset.g) setFront(-1);
  });
  track.addEventListener('focusin', e => { const b = e.target.closest('.garment'); if (!b) return; focusInRail = true; if (!isTouch()) setFront(+b.dataset.g); });
  track.addEventListener('focusout', e => { if (!track.contains(e.relatedTarget)) { focusInRail = false; hold(600); if (!isTouch()) setFront(-1); } });
  track.addEventListener('keydown', e => {
    const b = e.target.closest('.garment'); if (!b) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSheet(+b.dataset.g, false); return; }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const item = (itemOf(+b.dataset.g) + (e.key === 'ArrowRight' ? 1 : -1) + N) % N;
    const gi = centreOn(item); setRoving(gi, true); setFront(gi);
  });
  rail.addEventListener('contextmenu', e => { if (e.target.closest('.garment')) e.preventDefault(); });

  /* ---------- ghost ---------- */
  const g = { phase:'idle', el:null, swing:null, turn:null, gi:-1, x:0, y:0, tx:0, ty:0, vx:0, lastX:0, lastT:0,
              th:0, om:0, scale:1, tscale:1, damping:P.dampingDrag, lag:P.followLag, hot:false, grabX:0, grabY:0, onArrive:null, raf:0, fade:false, lastFrame:0 };
  const lastPointer = { x: 0, y: 0 };
  function makeGhost(gi, fromAngle) {
    const hang = hangs[gi], r = hang.getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'ghost';
    const sw = document.createElement('div'); sw.className = 'swing';
    const turn = hang.querySelector('.turn').cloneNode(true);
    turn.querySelectorAll('img').forEach(im => im.loading = 'eager');
    if (fromAngle) turn.style.setProperty('--ry', fromAngle + 'deg');
    sw.appendChild(turn); el.appendChild(sw); body.appendChild(el);
    if (fromAngle) { void turn.offsetWidth; turn.style.removeProperty('--ry'); }
    hang.classList.add('is-lifted');
    Object.assign(g, { el, swing: sw, turn, gi, x: r.left, y: r.top, tx: r.left, ty: r.top, th: sway.a, om: 0, vx: 0, scale: 1, tscale: 1, hot: false, fade: false, onArrive: null });
    el.style.transform = `translate3d(${r.left}px,${r.top}px,0)`;
  }
  function destroyGhost() { if (g.el) g.el.remove(); g.el = g.swing = g.turn = null; g.phase = 'idle'; }
  function startLoop() { if (!g.raf) { g.lastFrame = performance.now(); g.raf = requestAnimationFrame(loop); } }
  function loop(t) {
    g.raf = 0; if (!g.el) return;
    const dt = Math.min(.032, (t - g.lastFrame) / 1000) || .016; g.lastFrame = t;
    g.x += (g.tx - g.x) * g.lag; g.y += (g.ty - g.y) * g.lag;
    if (g.phase === 'drag') {
      g.vx *= .86;
      const cx = g.x + W / 2, cy = g.y + H * .5;
      const zr = zone.getBoundingClientRect(), zx = zr.left + zr.width / 2, zy = zr.top + zr.height / 2;
      const hot = Math.hypot(cx - zx, cy - zy) < P.dropRadius;
      if (hot !== g.hot) { g.hot = hot; zone.classList.toggle('is-hot', hot); g.tscale = hot ? P.hotScale : P.liftScale; }
      if (hot) { g.x += (zx - W / 2 - g.x) * .12; g.y += (zy - H * .45 - g.y) * .12; }
    }
    const drive = g.phase === 'drag' ? clamp(-g.vx * P.velocityCoupling, -P.maxTilt, P.maxTilt) : 0;
    if (reduced.matches) { g.th = 0; g.om = 0; } else { g.om += (P.stiffness * (drive - g.th) - g.damping * g.om) * dt; g.th += g.om * dt; }
    g.scale += (g.tscale - g.scale) * .22;
    g.el.style.transform = `translate3d(${g.x.toFixed(2)}px,${g.y.toFixed(2)}px,0)`;
    g.swing.style.transformOrigin = '50% 3.5%';
    g.swing.style.transform = `rotate(${g.th.toFixed(3)}deg) scale(${g.scale.toFixed(4)})`;
    if (g.fade) g.el.style.opacity = clamp(g.scale / .7, 0, 1).toFixed(3);
    const settled = Math.hypot(g.tx - g.x, g.ty - g.y) < .6 && Math.abs(g.th) < .25 && Math.abs(g.om) < 1.5 && Math.abs(g.tscale - g.scale) < .01;
    if (g.phase === 'drag' || !settled) { startLoop(); return; }
    if ((g.phase === 'bag' || g.phase === 'toHeader') && g.scale > .03) { startLoop(); return; }
    const cb = g.onArrive; g.onArrive = null; if (cb) cb();
  }

  /* ---------- pointer: pan the rail, tap to open, lift to bag ---------- */
  let press = null;   // {gi|-1, x, y, lx, lt, vx, timer, type}
  rail.addEventListener('pointerdown', e => {
    if (e.button !== 0 || g.phase !== 'idle') return;
    const b = e.target.closest('.garment');
    press = { gi: b ? +b.dataset.g : -1, x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), vx: 0, timer: 0, type: e.pointerType };
    fling = 0; lastPointer.x = e.clientX; lastPointer.y = e.clientY;
    try { rail.setPointerCapture(e.pointerId); } catch (_) {}
    if (b && e.pointerType !== 'mouse') press.timer = setTimeout(() => { if (press && !panning) lift(press.gi, { clientX: press.x, clientY: press.y }); }, P.longPressMs);
  });
  rail.addEventListener('pointermove', e => {
    lastPointer.x = e.clientX; lastPointer.y = e.clientY;
    if (g.phase === 'drag') { dragMove(e); return; }
    if (!press) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y, d = Math.hypot(dx, dy);
    if (!panning) {
      // a mouse dragging a garment lifts it; anything else moving sideways pans the rail
      if (press.type === 'mouse' && press.gi >= 0 && d > P.dragThreshold) { lift(press.gi, e); return; }
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { panning = true; if (press.timer) clearTimeout(press.timer); setFront(-1); }
      else if (press.timer && d > 10) { clearTimeout(press.timer); press.timer = 0; }
      if (!panning) return;
    }
    const now = performance.now(), dt = Math.max(8, now - press.lt) / 1000, inc = e.clientX - press.lx;
    offset -= inc; press.vx = press.vx * .5 + (-inc / dt) * .5; press.lx = e.clientX; press.lt = now;
  });
  const endPress = e => {
    if (g.phase === 'drag') { press = null; release(); return; }
    if (!press) return;
    const was = press; press = null; if (was.timer) clearTimeout(was.timer);
    if (panning) { panning = false; fling = clamp(was.vx, -3000, 3000); hold(); return; }
    hold(was.type === 'mouse' ? 300 : P.resumeAfterMs);
    if (e.type === 'pointerup' && was.gi >= 0 && Math.hypot(e.clientX - was.x, e.clientY - was.y) < P.dragThreshold) openSheet(was.gi, false);
  };
  rail.addEventListener('pointerup', endPress);
  rail.addEventListener('pointercancel', endPress);
  document.addEventListener('touchmove', e => { if (g.phase === 'drag' || panning) e.preventDefault(); }, { passive: false });
  addEventListener('blur', () => { if (g.phase === 'drag') release(); });

  function lift(gi, e) {
    if (press && press.timer) { clearTimeout(press.timer); press.timer = 0; }
    fling = 0; speed = 0;
    const fromAngle = hangs[gi].classList.contains('is-front') ? 0 : (isTouch() ? P.restAngleTouch : P.restAngle);
    if (isTouch()) setFront(gi, false);
    makeGhost(gi, fromAngle);
    g.grabX = e.clientX - g.x; g.grabY = e.clientY - g.y;
    g.phase = 'drag'; g.damping = P.dampingDrag; g.lag = P.followLag; g.tscale = P.liftScale;
    g.lastX = e.clientX; g.lastT = performance.now();
    zone.classList.add('is-visible'); renderCaption(); startLoop();
  }
  function dragMove(e) {
    const now = performance.now(), dt = Math.max(4, now - g.lastT) / 1000;
    g.vx = g.vx * .55 + ((e.clientX - g.lastX) / dt) * .45; g.lastX = e.clientX; g.lastT = now;
    g.tx = e.clientX - g.grabX; g.ty = e.clientY - g.grabY;
  }
  function release() { if (g.hot) bagDrop(); else hangBack(); }
  function hangBack() {
    g.phase = 'return'; g.damping = P.dampingFree; g.lag = .16; g.tscale = 1;
    const r = hangs[g.gi].getBoundingClientRect(); g.tx = r.left; g.ty = r.top;
    zone.classList.remove('is-visible', 'is-hot'); g.onArrive = restore; startLoop();
  }
  function restore() {
    const gi = g.gi, hang = hangs[gi];
    hang.classList.remove('is-lifted'); destroyGhost(); hold();
    if (isTouch()) { frontIdx = -2; }
    else { const el = document.elementFromPoint(lastPointer.x, lastPointer.y); setFront(hang.contains(el) ? gi : -1); }
    renderCaption();
  }
  function bagDrop() {
    g.phase = 'bag'; g.lag = .22; g.tscale = 0; g.fade = true; g.damping = P.dampingDrag;
    const zr = zone.getBoundingClientRect();
    g.tx = zr.left + zr.width / 2 - W / 2; g.ty = zr.top + zr.height / 2 - H * .35;
    zone.classList.remove('is-hot'); zone.classList.add('is-taking');
    g.onArrive = () => { zone.classList.remove('is-visible', 'is-taking'); const gi = g.gi; destroyGhost(); openSheet(gi, true, true); };
    startLoop();
  }

  /* ---------- sheet ---------- */
  const sh = { open: false, item: -1, gi: -1, bag: false, size: null, side: 'front' };
  const sheetName = $('#sheet-name'), sheetSub = $('#sheet-sub'), sheetCounter = $('#sheet-counter'), sheetPrice = $('#sheet-price'),
        sheetPill = $('#sheet-pill'), sheetLink = $('#sheet-link'), sizesEl = $('#sizes'), detailsEl = $('#details'), cta = $('#cta'), segBtns = [...document.querySelectorAll('.seg-btn')];
  function stageTarget() {
    const sr = stage.getBoundingClientRect();
    const s = Math.min((sr.width - 96) / W, (sr.height - 10) / H);
    return { x: sr.left + sr.width / 2 - W / 2, y: sr.top + (sr.height - H * s) / 2 - H * s * .02, s };
  }
  function openSheet(gi, bagMode, fromBag) {
    if (sh.open) return;
    fling = 0; speed = 0;
    sh.open = true; sh.gi = gi; sh.item = itemOf(gi); sh.bag = bagMode;
    sheet.hidden = false; body.classList.add('lock'); sheetPill.hidden = !bagMode;
    if (!g.el) makeGhost(gi, hangs[gi].classList.contains('is-front') ? 0 : (isTouch() ? P.restAngleTouch : P.restAngle));
    fillSheet(); renderCaption();
    if (fromBag) { const zr = zone.getBoundingClientRect(); g.x = zr.left + zr.width / 2 - W / 2; g.y = zr.top - H * .2; g.scale = .1; g.el.style.opacity = ''; }
    g.fade = false; g.phase = 'toSheet'; g.lag = .2; g.damping = P.dampingFree;
    const t = stageTarget(); g.tx = t.x; g.ty = t.y; g.tscale = t.s; g.om += 40;
    g.onArrive = () => { g.phase = 'sheet'; };
    startLoop();
    setTimeout(() => $('.icon-btn[data-close]').focus({ preventScroll: true }), 50);
  }
  function fillSheet() {
    const it = items[sh.item];
    sheetName.textContent = it.name; sheetSub.textContent = it.sub; sheetLink.href = OFFRAIL.url(it);
    sheetCounter.textContent = `${pad2(sh.item + 1)} / ${pad2(N)}`; sheetPrice.textContent = `Â£${it.price}`;
    sizesEl.innerHTML = it.sizes.map(s => `<button class="size" type="button" role="radio" aria-checked="false" data-size="${s}">${s}</button>`).join('');
    detailsEl.innerHTML = it.details.map((d, n) => `<button class="thumb" type="button" data-src="${A}${d}.webp?v=${OFFRAIL.v}" aria-label="Close-up ${n + 1}"><img src="${A}${d}.webp?v=${OFFRAIL.v}" alt="" loading="lazy"></button>`).join('');
    sh.size = null; updateCta(); hideZoom(); setSide(it.rail);
  }
  function updateCta() {
    const it = items[sh.item];
    cta.disabled = !sh.size; cta.classList.toggle('ready', !!sh.size);
    cta.textContent = sh.size ? `${sh.bag ? 'Bag it' : 'Add to bag'} Â· ${sh.size} Â· Â£${it.price}` : (sh.bag ? 'Pick your size to bag it' : 'Select a size');
  }
  sizesEl.addEventListener('click', e => {
    const b = e.target.closest('.size'); if (!b) return;
    sh.size = b.dataset.size;
    [...sizesEl.children].forEach(c => { const on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-checked', on); });
    updateCta();
  });
  function setSide(side) {
    sh.side = side;
    segBtns.forEach(b => b.classList.toggle('is-on', b.dataset.side === side));
    if (g.el) g.el.classList.toggle('is-back', side !== items[sh.item].rail);
  }
  segBtns.forEach(b => b.addEventListener('click', () => {
    hideZoom(); if (b.dataset.side === sh.side) return;
    setSide(b.dataset.side);
    if (g.el && !reduced.matches) { g.om += b.dataset.side === 'back' ? -90 : 90; startLoop(); }
  }));
  function showZoom(btn) { zoom.src = btn.dataset.src; zoom.hidden = false; if (g.el) g.el.style.visibility = 'hidden'; [...detailsEl.children].forEach(c => c.classList.toggle('is-on', c === btn)); }
  function hideZoom() { zoom.hidden = true; if (g.el) g.el.style.visibility = ''; [...detailsEl.children].forEach(c => c.classList.remove('is-on')); }
  detailsEl.addEventListener('click', e => { const b = e.target.closest('.thumb'); if (!b) return; b.classList.contains('is-on') ? hideZoom() : showZoom(b); });
  zoom.addEventListener('click', hideZoom);

  function go(delta) {
    if (!sh.open || g.phase !== 'sheet') return;
    hideZoom();
    hangs[sh.gi].classList.remove('is-lifted');
    sh.item = (sh.item + delta + N) % N;
    const gi = centreOn(sh.item);           // the rail behind the sheet follows along
    hangs[gi].classList.add('is-lifted'); sh.gi = gi; g.gi = gi;
    const old = g.turn, next = hangs[gi].querySelector('.turn').cloneNode(true);
    next.querySelectorAll('img').forEach(im => im.loading = 'eager');
    g.el.classList.remove('is-back');
    if (reduced.matches) old.replaceWith(next);
    else {
      old.classList.add('leave'); next.classList.add('enter'); g.swing.appendChild(next);
      old.addEventListener('animationend', () => old.remove(), { once: true });
      next.addEventListener('animationend', () => next.classList.remove('enter'), { once: true });
      g.om += delta * 110;
    }
    g.turn = next; fillSheet(); startLoop();
  }
  $('#prev').addEventListener('click', () => go(-1));
  $('#next').addEventListener('click', () => go(1));
  function closeSheet() {
    if (!sh.open || (g.phase !== 'sheet' && g.phase !== 'toSheet')) return;
    sh.open = false; sheet.hidden = true; body.classList.remove('lock');
    hideZoom(); g.el.classList.remove('is-back');
    // return to whichever copy of this piece is on screen now
    hangs[sh.gi].classList.remove('is-lifted');
    const gi = centreOn(sh.item); hangs[gi].classList.add('is-lifted'); g.gi = gi;
    const r = hangs[gi].getBoundingClientRect();
    g.phase = 'return'; g.lag = .18; g.damping = P.dampingFree; g.tscale = 1; g.tx = r.left; g.ty = r.top;
    g.onArrive = restore; startLoop();
  }
  sheet.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => {
    if (!sh.open) return;
    if (e.key === 'Escape') { zoom.hidden ? closeSheet() : hideZoom(); }
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });

  cta.addEventListener('click', () => {
    if (!sh.size || g.phase !== 'sheet') return;
    const it = items[sh.item], size = sh.size;
    sh.open = false; sheet.hidden = true; body.classList.remove('lock');
    hideZoom(); g.el.classList.remove('is-back');
    const br = bagbtn.getBoundingClientRect();
    g.phase = 'toHeader'; g.lag = .2; g.tscale = 0; g.fade = true; g.damping = P.dampingDrag;
    g.tx = br.left + br.width / 2 - W / 2; g.ty = br.top + br.height / 2 - H * .1;
    g.onArrive = () => {
      const gi = g.gi; destroyGhost(); hangs[gi].classList.remove('is-lifted'); hold();
      Bag.add(it.slug, size); window.toast(`Added Â· ${it.label} Â· ${size}`);
      if (!isTouch()) setFront(-1);
      renderCaption();
    };
    startLoop();
  });

  /* ---------- init ---------- */
  root.style.setProperty('--rest', (isTouch() ? P.restAngleTouch : P.restAngle) + 'deg');
  if (isTouch()) introHint.textContent = 'The drop moves along the rail by itself. Swipe to browse, tap one to open it, or hold one to lift it off and drop it in your bag.';
  let rT = 0; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(size, 120); });
  size();
  centreOn(1); prevOffset = offset;
  requestAnimationFrame(frame);
})();