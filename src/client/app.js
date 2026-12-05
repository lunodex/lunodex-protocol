import { startReveal, startScroll, startParallax, startSpotlight, still, onMotionChange } from './motion.js';
import { startMarket } from './market.js';
import { hologram } from './hologram.js';
import { startTour } from './tour.js';

const boot = JSON.parse(document.getElementById('boot').textContent);
const { copy, register } = boot;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

function header() {
  const top = $('#top'), btn = $('#menu'), drawer = $('#drawer');
  const set = (open) => { drawer.hidden = !open; btn.setAttribute('aria-expanded', String(open)); top.classList.toggle('is-open', open); };
  btn.addEventListener('click', () => set(drawer.hidden));
  drawer.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  const measure = () => { if (drawer.hidden) document.documentElement.style.setProperty('--head', `${top.offsetHeight}px`); };
  new ResizeObserver(measure).observe(top);
}

function contract() {
  const slot = $('#ca');
  if (register.contract.state !== 'stated' || !register.contract.value) return;
  const hint = slot.querySelector('.ca-hint');
  let timer = 0;
  slot.addEventListener('click', async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(register.contract.value); }
    catch {
      const range = document.createRange();
      range.selectNodeContents(slot.querySelector('.ca-value'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      ok = document.execCommand('copy');
    }
    hint.textContent = ok ? copy.ca.done : copy.ca.fail;
    slot.classList.toggle('is-copied', ok);
    clearTimeout(timer);
    timer = setTimeout(() => { hint.textContent = copy.ca.hint; slot.classList.remove('is-copied'); }, 2200);
  });
}

function phrases() {
  const node = $('#phrase');
  let i = 0;
  setInterval(() => {
    if (still() || document.hidden) return;
    node.classList.add('is-out');
    setTimeout(() => {
      i = (i + 1) % copy.hero.phrases.length;
      node.textContent = `“${copy.hero.phrases[i]}”`;
      // The next phrase enters from below.
      node.classList.replace('is-out', 'is-in');
      void node.offsetWidth;
      node.classList.remove('is-in');
    }, 350);
  }, 3200);
}

function flow() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = $('#iso');
  const P = (a, b, s = 0) => `${200 + (a - b) * 26},${150 + (a + b) * 15 - s}`;
  const shape = (tag, attrs, parent = svg) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent.append(n);
    return n;
  };
  const plate = [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]];
  shape('polygon', { class: 'plate', points: plate.map(([a, b]) => P(a, b)).join(' ') });
  shape('polyline', { class: 'edge', points: [plate[3], plate[2], plate[1]].map(([a, b]) => P(a, b, -12)).join(' ') });
  for (const [a, b] of [plate[3], plate[2], plate[1]]) {
    const [x1, y1] = P(a, b).split(','), [x2, y2] = P(a, b, -12).split(',');
    shape('line', { class: 'edge', x1, y1, x2, y2 });
  }
  const cubes = Array.from({ length: 9 }, (_, i) => ({ i, x: (i % 3) * 1.1 - 1.6, y: Math.floor(i / 3) * 1.1 - 1.6 }))
    .sort((p, q) => p.x + p.y - (q.x + q.y))
    .map(({ i, x, y }) => {
      const g = shape('g', { class: 'cube' });
      const u = 0.82, h = 28;
      const a = [x, y], b = [x + u, y], c = [x + u, y + u], d = [x, y + u];
      const poly = (cls, pts) => shape('polygon', { class: cls, points: pts.join(' ') }, g);
      poly('f-left', [...[d, c].map((p) => P(...p, h)), ...[c, d].map((p) => P(...p))]);
      poly('f-right', [...[b, c].map((p) => P(...p, h)), ...[c, b].map((p) => P(...p))]);
      poly('f-top', [a, b, c, d].map((p) => P(...p, h)));
      return { i, g };
    });
  const [cx, cy] = P(2.2, -2.2).split(',');
  shape('line', { class: 'beam', x1: cx, y1: cy, x2: 350, y2: 40 });
  shape('circle', { class: 'halo', cx: 350, cy: 40, r: 7 });
  shape('circle', { class: 'core', cx: 350, cy: 40, r: 2.5 });

  const lit = [[4], [0, 2, 4, 6, 8], [1, 3, 4, 5, 7], [0, 1, 2, 5, 8], [0, 4, 8]];
  const items = $$('.step'), auto = $('#auto'), caption = $('#iso-caption');
  let step = 0, playing = !still(), visible = false, timer = 0;
  const paint = () => {
    clearTimeout(timer);
    const running = playing && visible && !still();
    items.forEach((li, i) => {
      li.classList.remove('is-running');
      li.classList.toggle('is-on', i === step);
      li.classList.toggle('is-done', i < step);
      li.querySelector('button').setAttribute('aria-expanded', String(i === step));
    });
    cubes.forEach(({ i, g }) => { const at = lit[step].indexOf(i); g.classList.toggle('lit', at >= 0); g.style.transitionDelay = at >= 0 ? `${at * 70}ms` : '0ms'; });
    caption.textContent = `${copy.flow.stage} 0${step + 1} / ${copy.flow.steps[step][0]}`;
    auto.querySelector('span').textContent = still() ? copy.flow.still : playing ? copy.flow.pause : copy.flow.play;
    auto.classList.toggle('is-playing', playing && !still());
    auto.disabled = still();
    if (running) {
      void items[step].offsetWidth;
      items[step].classList.add('is-running');
      timer = setTimeout(() => { step = (step + 1) % items.length; paint(); }, 5200);
    }
  };
  items.forEach((li, i) => li.querySelector('button').addEventListener('click', () => { step = i; playing = false; paint(); }));
  auto.addEventListener('click', () => { playing = !playing; paint(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; paint(); }, { threshold: 0.2 }).observe($('#flow'));
  onMotionChange(() => { playing = !still(); paint(); });
  paint();
}

function demo(face) {
  const d = copy.demo;
  const side = $('#demo-side');
  const detail = $('#demo-detail'), screen = $('#screen'), utter = $('#utter'), state = $('#utter-state');
  const play = $('#play'), advance = $('#advance');
  let scene = 0, phase = 0, done = 0, playing = !still(), rejected = false, visible = false, timer = 0;
  const S = () => d.scenarios[scene];
  const finished = () => done >= S().actions.length;
  const waiting = () => phase >= 3 && !finished() && !rejected && S().actions[done][1] === 'ask';

  const tick = () => { if (phase < 3) phase += 1; else if (!finished() && !waiting()) { done += 1; if (finished()) phase = 4; } paint(); };

  // The mock screen cross-fades only when its scene changes.
  function stage() {
    const s = S();
    const sceneKey = phase >= 3 ? `${scene}.${done}.${rejected}` : 'idle';
    if (screen.dataset.key === sceneKey) return;
    screen.dataset.key = sceneKey;
    for (const old of screen.children) { old.classList.add('leave'); setTimeout(() => old.remove(), still() ? 0 : 400); }
    const view = el('div', 'view');
    if (phase < 3) {
      const dock = el('div', 'dock');
      for (let i = 0; i < 4; i++) dock.append(el('i'));
      view.append(dock);
    } else {
      const win = el('div', 'window'), bar = el('div', 'window-bar'), body = el('div', 'window-body');
      bar.append(el('i'), el('i'), el('i'), el('span', '', s.screen[0]));
      body.append(el('p', '', done > 0 ? s.screen[1] : '…'), el('p', 'dim', finished() ? s.screen[2] : ''));
      if (!finished() && !rejected) {
        const cursor = el('span', 'cursor');
        cursor.style.left = `${[14, 44, 66][done] ?? 14}%`;
        cursor.append(el('i'));
        body.append(cursor);
      }
      win.append(bar, body);
      view.append(win);
    }
    screen.append(view);
  }

  function paint() {
    clearTimeout(timer);
    const s = S();
    state.textContent = phase === 0 ? d.listening : d.captured;
    utter.textContent = `“${s.say}”`;
    utter.classList.toggle('caret', phase === 0);
    face.speak(phase === 0 && visible && !still());
    $$('.pipe li').forEach((li, i) => li.classList.toggle('is-on', phase >= i));

    const parts = [], extra = [];
    if (phase >= 2) {
      const box = el('div', 'box');
      box.append(el('p', 'micro lilac', d.meaning));
      for (const [k, v] of [['goal', s.goal], ['target', s.target], ['risk', s.risk]]) {
        const p = el('p');
        p.append(el('span', 'dim', `${k} `), el('span', k === 'goal' ? 'accent' : '', v));
        box.append(p);
      }
      parts.push(box);
    }
    if (phase >= 3) {
      const ul = el('ul', 'plan');
      s.actions.forEach(([label, gate], i) => {
        const li = el('li', i < done ? 'done' : i === done && !rejected ? 'now' : 'next');
        li.style.setProperty('--i', i);
        li.append(el('i', 'mark'), el('span', '', label), el('span', `micro ${gate === 'ask' ? 'lilac' : 'dim'}`, gate === 'ask' ? d.ask : d.auto));
        ul.append(li);
      });
      parts.push(ul);
    }
    if (waiting()) {
      const box = el('div', 'approval');
      const row = el('div');
      const yes = el('button', 'chip solid', d.allow), no = el('button', 'chip', d.reject);
      yes.type = no.type = 'button';
      yes.addEventListener('click', () => { done += 1; if (finished()) phase = 4; paint(); });
      no.addEventListener('click', () => { rejected = true; playing = false; paint(); });
      row.append(yes, no);
      box.append(el('p', 'micro lilac', d.yourCall), el('p', '', `${s.actions[done][0]}. ${d.waits}`), row);
      extra.push(box);
    }
    if (rejected) extra.push(el('p', 'verdict', d.rejected));
    if (finished()) extra.push(el('p', 'verdict', d.finished));
    // Rebuild only on real change so entrance animations do not replay.
    const key = [scene, phase, done, rejected].join('.');
    if (detail.dataset.key !== key) {
      detail.dataset.key = key;
      detail.replaceChildren(...parts);
      side.replaceChildren(...extra);
      stage();
    }
    const stuck = finished() || rejected;
    play.textContent = playing && !stuck ? d.hold : d.run;
    play.disabled = stuck;
    advance.disabled = stuck || waiting();
    if (playing && visible && !stuck && !waiting() && !still() && !document.hidden) timer = setTimeout(tick, phase === 0 ? 1800 : 1300);
  }
  const restart = (n) => {
    scene = n; phase = still() ? 3 : 0; done = 0; rejected = false; playing = !still();
    $$('[data-scenario]').forEach((b, i) => b.setAttribute('aria-selected', String(i === n)));
    detail.dataset.key = '';
    screen.dataset.key = '';
    paint();
  };
  $$('[data-scenario]').forEach((b, i) => b.addEventListener('click', () => restart(i)));
  play.addEventListener('click', () => { playing = !playing; paint(); });
  advance.addEventListener('click', () => { playing = false; tick(); });
  $('#reset').addEventListener('click', () => restart(scene));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; paint(); }, { threshold: 0.15 }).observe($('#rehearsal'));
  document.addEventListener('visibilitychange', paint);
  restart(0);
}

function mic() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of [['viewBox', '0 0 24 24'], ['class', 'mic'], ['aria-hidden', 'true']]) svg.setAttribute(k, v);
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3');
  svg.append(path);
  return svg;
}

function desks() {
  const text = $('#desk-text');
  const show = (n) => {
    const x = copy.desks.list[n];
    $$('.scene').forEach((s, i) => { s.classList.toggle('is-on', i === n); s.setAttribute('aria-hidden', String(i !== n)); });
    $$('[data-desk]').forEach((b, i) => b.setAttribute('aria-selected', String(i === n)));
    const wrap = el('div'), says = el('div', 'says');
    x.says.forEach((s) => { const chip = el('span'); chip.append(mic(), s); says.append(chip); });
    wrap.append(el('p', 'micro accent', x.mode), el('h3', 'display', x.title), el('p', 'scope', x.scope), says);
    text.replaceChildren(wrap);
  };
  $$('[data-desk]').forEach((b, i) => b.addEventListener('click', () => show(i)));
  show(0);
  const more = $('#more'), body = $('#more-body');
  more.addEventListener('click', () => { body.hidden = !body.hidden; more.setAttribute('aria-expanded', String(!body.hidden)); });
}

function guard() {
  const list = $('#mode-rows'), pill = $('.seg-pill');
  $$('[data-mode]').forEach((b, n) => b.addEventListener('click', () => {
    $$('[data-mode]').forEach((o, i) => o.setAttribute('aria-checked', String(i === n)));
    pill.style.transform = `translateX(${n * 100}%)`;
    list.replaceChildren(...copy.guard.modes[n].rows.map(([t, s]) => {
      const li = el('li', 'swap');
      li.append(el('span', '', t), el('span', `badge badge-${s}`, copy.guard.badge[s]));
      return li;
    }));
  }));
}

header();
contract();
startScroll();
startReveal();
startParallax();
startSpotlight();
phrases();
hologram($('.hero-holo'));
flow();
demo(hologram($('.mini-holo')));
desks();
guard();
startMarket(boot);
startTour();
