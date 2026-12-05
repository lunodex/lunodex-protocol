import { POLL_MS, backoffDelay, topSolana, pickPair, trendingRows, figures, httpsUrl, logoChain, DASH, FORMAT, formatPrice, formatChange } from './market-core.js';
import { countTo } from './motion.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

// Walks the candidate images in order, ending in a letter tile.
function setLogo(holder, candidates, letter) {
  const key = candidates.join('|') + letter;
  if (holder.dataset.key === key) return;
  holder.dataset.key = key;
  const tile = () => { holder.replaceChildren(document.createTextNode((letter || '?').slice(0, 1).toUpperCase())); holder.dataset.tile = '1'; };
  const attempt = (i) => {
    if (i >= candidates.length) return tile();
    const img = new Image();
    img.alt = ''; img.width = 40; img.height = 40; img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => { if (holder.dataset.key === key) { holder.replaceChildren(img); delete holder.dataset.tile; } };
    img.onerror = () => { if (holder.dataset.key === key) attempt(i + 1); };
    img.src = candidates[i];
  };
  if (!holder.firstElementChild) tile();
  attempt(0);
}

function paintNumbers(row, f) {
  for (const [k, v] of Object.entries(f)) {
    const node = row.querySelector(`[data-num="${k}"]`);
    countTo(node, v, FORMAT[k]);
    if (k === 'change') { node.classList.toggle('up', v > 0); node.classList.toggle('down', v < 0); }
  }
}

function buildRow(labels) {
  const li = el('li', 'row enter');
  li.dataset.spot = '';
  const body = el('a', 'row-body');
  body.target = '_blank'; body.rel = 'noopener noreferrer';
  const token = el('span', 'cell c-token');
  const names = el('span', 'names');
  names.append(el('b'), el('small'));
  token.append(el('span', 'avatar'), names);
  body.append(el('span', 'cell c-rank'), token);
  ['price', 'change', 'volume', 'liquidity'].forEach((k, i) => {
    const cell = el('span', `cell c-${k}`);
    cell.dataset.label = labels[i + 2];
    const b = el('b', '', DASH);
    b.dataset.num = k;
    cell.append(b);
    body.append(cell);
  });
  li.append(body);
  return li;
}

export function startMarket(boot) {
  const { register, copy, logo } = boot;
  const rows = document.getElementById('rows');
  const ticker = document.getElementById('ticker');
  const note = document.getElementById('board-note');
  const feeds = [...document.querySelectorAll('[data-feed]')];
  const setFeed = (state, text, detail = '') => {
    feeds.forEach((f) => { f.dataset.feed = state; f.querySelector('[data-feed-text]').textContent = text; });
    note.textContent = detail;
  };

  // The board answers to the market record alone.
  if (register.market.state !== 'stated' || !register.market.value) {
    setFeed('error', copy.runtime.off);
    rows.querySelectorAll('.is-skeleton').forEach((n) => n.remove());
    return;
  }
  const src = register.market.value;
  const ca = register.contract.state === 'stated' ? register.contract.value : null;
  const ownRow = rows.querySelector('[data-own]');
  const cache = new Map();   // address -> last good token
  const nodes = new Map();   // address -> row element
  let board = null;          // last good ranked list
  let timer = 0, running = false, again = false, failures = 0;

  // ---- own token: two independent sources, neither waits for the other ----
  const own = { pair: null, pump: null };
  function paintOwn() {
    const symbol = own.pair?.baseToken?.symbol || own.pump?.symbol || copy.board.own;
    ownRow.querySelector('[data-own-symbol]').textContent = symbol;
    ownRow.querySelector('[data-own-name]').textContent = own.pair?.baseToken?.name || own.pump?.name || copy.board.ownTag;
    setLogo(ownRow.querySelector('[data-own-logo]'), logoChain(httpsUrl(own.pump?.image_uri), httpsUrl(own.pair?.info?.imageUrl), logo), symbol);
    const url = httpsUrl(own.pair?.url);
    const body = ownRow.querySelector('.row-body');
    if (url && body.tagName !== 'A') {
      const a = el('a', 'row-body');
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.append(...body.childNodes);
      body.replaceWith(a);
    }
    if (url) ownRow.querySelector('a.row-body').href = url;
  }
  function loadOwn() {
    if (!ca) return Promise.resolve(true);
    const dex = getJson(src.pairsByToken + encodeURIComponent(ca)).then((data) => {
      const pair = pickPair(data?.pairs, ca);
      if (pair) own.pair = pair;
      paintOwn();
      paintNumbers(ownRow, figures(own.pair));
      return true;
    }).catch(() => {
      if (!own.pair) paintNumbers(ownRow, figures(null));
      return false;
    });
    getJson(src.pump + encodeURIComponent(ca)).then((coin) => { if (coin) { own.pump = coin; paintOwn(); } }).catch(() => {});
    return dex;
  }

  // ---- ranked list ----
  async function loadToken(boost) {
    const address = boost.tokenAddress;
    try {
      const pairs = await getJson(src.tokens + encodeURIComponent(address));
      const pair = pickPair(pairs, address);
      if (!pair) throw new Error('empty');
      const meta = pair.baseToken?.address === address ? pair.baseToken : pair.quoteToken;
      const token = {
        address,
        symbol: meta?.symbol || address.slice(0, 4),
        name: meta?.name || DASH,
        images: logoChain(httpsUrl(pair.info?.imageUrl), httpsUrl(boost.icon)),
        url: httpsUrl(pair.url) || httpsUrl(boost.url),
        figures: figures(pair),
        ok: true,
      };
      cache.set(address, token);
      return token;
    } catch {
      const last = cache.get(address);
      if (last) return { ...last, ok: false };
      return { address, symbol: address.slice(0, 4), name: DASH, images: logoChain(httpsUrl(boost.icon)), url: httpsUrl(boost.url), figures: figures(null), ok: false };
    }
  }

  function paintRows(list) {
    const first = !!rows.querySelector('.is-skeleton');
    rows.querySelectorAll('.is-skeleton, .is-empty').forEach((n) => n.remove());
    const shown = trendingRows(list, ca);
    const keep = new Set(shown.map((t) => t.address));
    for (const [address, node] of nodes) if (!keep.has(address)) { node.remove(); nodes.delete(address); }
    shown.forEach((t, i) => {
      let node = nodes.get(t.address);
      if (!node) {
        node = buildRow(copy.board.cols);
        node.style.setProperty('--i', first ? i : 0);
        node.addEventListener('animationend', (e) => { if (e.animationName === 'enter') node.classList.remove('enter'); });
        nodes.set(t.address, node);
      }
      node.querySelector('.c-rank').textContent = String(i + 2);
      node.querySelector('.names b').textContent = t.symbol;
      node.querySelector('.names small').textContent = t.name;
      setLogo(node.querySelector('.avatar'), t.images, t.symbol);
      const a = node.querySelector('a.row-body');
      if (t.url) a.href = t.url; else a.removeAttribute('href');
      const at = rows.children[i + 1];
      if (at !== node) rows.insertBefore(node, at || null);
      paintNumbers(node, t.figures);
    });
  }

  function paintTicker(list) {
    const group = () => list.map((t) => {
      const s = el('span', 'tick');
      const change = el('span', t.figures.change > 0 ? 'up' : t.figures.change < 0 ? 'down' : '', formatChange(t.figures.change));
      s.append(el('b', '', t.symbol), el('span', '', formatPrice(t.figures.price)), change);
      return s;
    });
    // Two identical halves make the -50% loop seamless; repeat short lists to fill wide screens.
    ticker.replaceChildren(...group(), ...group(), ...group(), ...group());
  }

  function paintEmpty() {
    rows.querySelectorAll('.is-skeleton, .is-empty').forEach((n) => n.remove());
    const li = el('li', 'row is-empty');
    const body = el('div', 'row-body');
    body.append(el('span', 'cell c-rank', DASH), el('span', 'cell c-token', copy.runtime.nodata));
    for (const k of ['price', 'change', 'volume', 'liquidity']) body.append(el('span', `cell c-${k}`, DASH));
    li.append(body);
    rows.append(li);
    ticker.replaceChildren(...Array.from({ length: 8 }, () => el('span', 'tick', `${DASH} ${copy.runtime.nodata}`)));
  }

  async function loadBoard() {
    try {
      const picks = topSolana(await getJson(src.boosts));
      if (!picks.length) throw new Error('empty');
      const list = await Promise.all(picks.map(loadToken));
      if (!list.some((t) => t.ok) && !board) throw new Error('tokens');
      board = list;
      paintRows(list);
      paintTicker(list);
      return list.every((t) => t.ok);
    } catch {
      if (!board) paintEmpty();
      return false;
    }
  }

  async function cycle() {
    if (document.hidden) return;
    if (running) { again = true; return; }
    running = true;
    clearTimeout(timer);
    const [boardOk, ownOk] = await Promise.all([loadBoard(), loadOwn()]);
    running = false;
    if (boardOk && ownOk) { failures = 0; setFeed('live', copy.runtime.live); }
    else {
      failures += 1;
      const detail = !ownOk && boardOk ? copy.runtime.ownDown : board ? copy.runtime.stale : copy.runtime.nodata;
      setFeed('error', board ? copy.runtime.retry : copy.runtime.down, detail);
    }
    if (again) { again = false; cycle(); return; }
    if (!document.hidden) timer = setTimeout(cycle, failures ? backoffDelay(failures) : POLL_MS);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer);
    else cycle();
  });
  if (ca) paintOwn();
  cycle();
}
