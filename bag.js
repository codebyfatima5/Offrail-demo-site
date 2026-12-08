/* Bag page: lines live in this browser via site.js. */
(() => {
  const list = document.getElementById('bag-lines'), empty = document.getElementById('bag-empty'), summary = document.getElementById('bag-summary');
  const sub = document.getElementById('bag-sub'), tot = document.getElementById('bag-total'), ship = document.getElementById('bag-ship');
  const FREE_FROM = 75, SHIP = 4.95;
  const money = n => `Â£${n.toFixed(2)}`;
  function render() {
    const lines = Bag.lines().map(l => ({ ...l, it: OFFRAIL.bySlug(l.slug) })).filter(l => l.it);
    empty.hidden = lines.length > 0; summary.hidden = lines.length === 0; list.hidden = lines.length === 0;
    list.innerHTML = lines.map(l => `
      <li class="line">
        <a class="line-img" href="${OFFRAIL.url(l.it)}"><img src="${OFFRAIL.img}${l.it.key}-${l.it.rail}.webp?v=${OFFRAIL.v}" alt="" loading="lazy"></a>
        <div class="line-info">
          <a class="line-name" href="${OFFRAIL.url(l.it)}">${l.it.name}</a>
          <span class="line-meta">${l.it.colour} Â· Size ${l.size}</span>
          <div class="qty" role="group" aria-label="Quantity">
            <button type="button" data-act="dec" data-slug="${l.slug}" data-size="${l.size}" aria-label="One fewer">âˆ’</button>
            <span>${l.qty}</span>
            <button type="button" data-act="inc" data-slug="${l.slug}" data-size="${l.size}" aria-label="One more">+</button>
          </div>
        </div>
        <div class="line-end">
          <span class="line-price">${money(l.it.price * l.qty)}</span>
          <button type="button" class="line-remove" data-act="rm" data-slug="${l.slug}" data-size="${l.size}">Remove</button>
        </div>
      </li>`).join('');
    const s = lines.reduce((n, l) => n + l.it.price * l.qty, 0), d = s >= FREE_FROM || s === 0 ? 0 : SHIP;
    sub.textContent = money(s); ship.textContent = d ? money(d) : 'Free'; tot.textContent = money(s + d);
    document.getElementById('bag-free').textContent = s >= FREE_FROM ? 'Free delivery unlocked.' : `${money(FREE_FROM - s)} more for free delivery.`;
  }
  list.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const l = Bag.lines().find(x => x.slug === b.dataset.slug && x.size === b.dataset.size); if (!l) return;
    Bag.set(l.slug, l.size, b.dataset.act === 'inc' ? l.qty + 1 : b.dataset.act === 'dec' ? l.qty - 1 : 0);
    render();
  });
  document.getElementById('bag-checkout').addEventListener('click', () => toast('OFFRAIL is a concept store, so checkout is switched off.'));
  addEventListener('storage', render);
  render();
})();