/* Shop grid: filter by line (the hash keeps it linkable: #tees, #jackets). */
(() => {
  const chips = [...document.querySelectorAll('.chip')], cards = [...document.querySelectorAll('.card')], count = document.getElementById('shop-count');
  function apply(line) {
    if (!['all', 'tees', 'jackets'].includes(line)) line = 'all';
    chips.forEach(c => c.setAttribute('aria-pressed', c.dataset.line === line));
    let n = 0; cards.forEach(c => { const show = line === 'all' || c.dataset.line === line; c.hidden = !show; if (show) n++; });
    count.textContent = `${n} piece${n === 1 ? '' : 's'}`;
  }
  chips.forEach(c => c.addEventListener('click', () => { apply(c.dataset.line); try { history.replaceState(null, '', c.dataset.line === 'all' ? location.pathname : '#' + c.dataset.line); } catch (_) {} }));
  apply((location.hash || '#all').slice(1));
  addEventListener('hashchange', () => apply(location.hash.slice(1)));
})();
