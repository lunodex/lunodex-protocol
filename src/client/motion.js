const query = window.matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => query.matches;
export const onMotionChange = (fn) => query.addEventListener('change', fn);

// Closed-form damped harmonic oscillator: displacement from 1 (rest at 0), zero initial velocity.
export function spring(t, k = 60, c = 16, m = 1) {
  const w = Math.sqrt(k / m);
  const z = c / (2 * Math.sqrt(k * m));
  if (z < 0.999) {
    const wd = w * Math.sqrt(1 - z * z);
    return Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
  }
  if (z <= 1.001) return Math.exp(-w * t) * (1 + w * t);
  const s = Math.sqrt(z * z - 1);
  const r1 = -w * (z - s), r2 = -w * (z + s);
  return (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

function springIn(node, delay) {
  let start = null, done = false;
  const settle = () => { done = true; node.style.translate = ''; };
  // Never leave content offset if frames are throttled.
  setTimeout(settle, delay + 1600);
  const frame = (now) => {
    if (done) return;
    if (start === null) start = now + delay;
    const t = Math.max(0, now - start) / 1000;
    const x = still() ? 0 : spring(t);
    if (Math.abs(x) < 0.002) { settle(); return; }
    node.style.translate = `0 ${(24 * x).toFixed(2)}px`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function startReveal() {
  const nodes = document.querySelectorAll('[data-reveal]');
  if (still() || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
      io.unobserve(e.target);
      springIn(e.target, Number(e.target.dataset.delay || 0));
    }
  }, { rootMargin: '0px 0px -60px 0px' });
  nodes.forEach((n) => { if (n.getBoundingClientRect().top > innerHeight) { n.style.translate = '0 24px'; io.observe(n); } else springIn(n, Number(n.dataset.delay || 0)); });
  onMotionChange(() => { if (still()) nodes.forEach((n) => { n.style.translate = ''; }); });
}

export function startScroll() {
  const bar = document.getElementById('progress');
  const top = document.getElementById('top');
  const links = [...document.querySelectorAll('.nav-link')];
  let queued = false;
  const paint = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    top.classList.toggle('is-solid', scrollY > 12);
    let current = '';
    for (const a of links) {
      const s = document.querySelector(a.getAttribute('href'));
      if (s && s.getBoundingClientRect().top < innerHeight * 0.4 && s.getBoundingClientRect().bottom > innerHeight * 0.4) current = a.getAttribute('href');
    }
    links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === current));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paint();
}

export function startParallax() {
  const hero = document.getElementById('intro');
  const layers = [...hero.querySelectorAll('[data-depth]')];
  const target = { x: 0, y: 0 }, now = { x: 0, y: 0 };
  let raf = 0;
  const frame = () => {
    raf = 0;
    if (still()) { layers.forEach((l) => { l.style.translate = ''; }); return; }
    now.x += (target.x - now.x) * 0.08;
    now.y += (target.y - now.y) * 0.08;
    const s = Math.min(scrollY, hero.offsetHeight);
    for (const l of layers) {
      const d = Number(l.dataset.depth);
      l.style.translate = `${(now.x * d * 18).toFixed(2)}px ${(now.y * d * 14 + s * d * 0.08).toFixed(2)}px`;
    }
    if (Math.abs(target.x - now.x) > 0.002 || Math.abs(target.y - now.y) > 0.002) kick();
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    target.x = e.clientX / innerWidth * 2 - 1;
    target.y = e.clientY / innerHeight * 2 - 1;
    kick();
  });
  hero.addEventListener('pointerleave', () => { target.x = 0; target.y = 0; kick(); });
  addEventListener('scroll', kick, { passive: true });
  onMotionChange(kick);
}

export function startSpotlight() {
  document.addEventListener('pointermove', (e) => {
    const node = e.target.closest?.('[data-spot]');
    if (!node || still()) return;
    const r = node.getBoundingClientRect();
    node.style.setProperty('--mx', `${e.clientX - r.left}px`);
    node.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

// Tweens a figure towards its new value and flashes the direction of travel.
export function countTo(node, value, format) {
  const prev = node.dataset.value === undefined ? null : Number(node.dataset.value);
  if (value === null) { delete node.dataset.value; node.textContent = format(null); return; }
  if (prev === value) return;
  node.dataset.value = String(value);
  const token = (node.tween = (node.tween || 0) + 1);
  if (still() || document.hidden) { node.textContent = format(value); return; }
  if (prev !== null) {
    const cls = value > prev ? 'flash-up' : 'flash-down';
    node.classList.remove('flash-up', 'flash-down');
    void node.offsetWidth;
    node.classList.add(cls);
  }
  const from = prev === null ? 0 : prev;
  let start = null;
  const frame = (t) => {
    if (node.tween !== token) return;
    if (start === null) start = t;
    const p = Math.min(1, (t - start) / 700);
    node.textContent = format(p === 1 ? value : from + (value - from) * (1 - (1 - p) ** 3));
    if (p < 1) requestAnimationFrame(frame);
  };
  node.textContent = format(from);
  requestAnimationFrame(frame);
}
