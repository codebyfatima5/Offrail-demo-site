    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 2600);
  }
  /* Arriving from another page of the site always starts at the top.
     Otherwise the browser can keep the scroll position of the page you left. */
  const NAV = 'offrail-nav';
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (_) {}
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || a.target === '_blank') return;
    try { const u = new URL(a.href, location.href); if (u.origin === location.origin && u.pathname !== location.pathname) sessionStorage.setItem(NAV, '1'); } catch (_) {}
  }, true);
  let internal = false;
  try { internal = sessionStorage.getItem(NAV) === '1'; sessionStorage.removeItem(NAV); } catch (_) {}
  try { if (!internal && document.referrer && new URL(document.referrer).origin === location.origin) internal = true; } catch (_) {}
  function toTop() {
    window.scrollTo(0, 0);
    const h = document.querySelector('header.top');
    if (h) try { h.scrollIntoView({ block: 'start', inline: 'nearest' }); } catch (_) {}   // also moves a scrolling container around the site
  }
  if (internal) {
    toTop();
    document.addEventListener('DOMContentLoaded', toTop);
    window.addEventListener('load', () => { toTop(); setTimeout(toTop, 120); });
  }
  window.addEventListener('pageshow', e => { if (e.persisted && internal) toTop(); });

  window.addEventListener('storage', e => { if (e.key === KEY) renderCount(); });
  document.addEventListener('DOMContentLoaded', () => {
    renderCount();
    const page = document.body.dataset.page;
    document.querySelectorAll('[data-nav]').forEach(a => { if (a.dataset.nav === page) a.setAttribute('aria-current', 'page'); });
  });
  window.Bag = Bag; window.toast = toast;
})();
