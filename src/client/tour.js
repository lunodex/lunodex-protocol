// Silent guided walk: spotlight, corner brackets, scan sweep and a travelling emblem.
import { spring, still } from './motion.js';
import { hologram } from './hologram.js';

const STEP_MS = 5200;

export function startTour() {
  const layer = document.getElementById('tour');
  const open = document.getElementById('walk');
  const leave = document.getElementById('walk-leave');
  const spot = layer.querySelector('.tour-spot');
  const orb = layer.querySelector('.tour-orb');
  const title = document.getElementById('walk-title');
  const steps = JSON.parse(layer.dataset.steps);
  const page = [...document.querySelectorAll('body > header, body > main, body > footer')];
  let face = null, index = -1, target = null, raf = 0, timer = 0, back = null;

  function follow() {
    if (target) {
      const r = target.getBoundingClientRect(), pad = 10;
      const x = Math.max(pad, r.left), y = Math.max(pad, r.top);
      const w = Math.max(0, Math.min(innerWidth - pad, r.right) - x);
      const h = Math.max(0, Math.min(innerHeight - pad, r.bottom) - y);
      spot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      spot.style.width = `${w}px`;
      spot.style.height = `${h}px`;
      spot.style.opacity = w > 20 && h > 20 ? '1' : '0';
    }
    raf = requestAnimationFrame(follow);
  }

  // Layout change of the emblem is replayed as a spring from its previous box.
  function moveOrb(change) {
    const from = orb.getBoundingClientRect();
    change();
    if (still() || !from.width) return;
    const to = orb.getBoundingClientRect();
    const dx = from.left - to.left, dy = from.top - to.top;
    let start = null;
    const frame = (t) => {
      if (start === null) start = t;
      const k = spring((t - start) / 1000);
      if (Math.abs(k) < 0.002 || layer.hidden) { orb.style.translate = ''; return; }
      orb.style.translate = `${dx * k}px ${dy * k}px`;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function show(n) {
    clearTimeout(timer);
    if (n >= steps.length) return end();
    index = n;
    const [id, text] = steps[n];
    target = document.getElementById(id);
    target.scrollIntoView({ behavior: still() ? 'instant' : 'smooth', block: 'start' });
    title.textContent = text;
    moveOrb(() => {
      orb.classList.toggle('is-intro', n === 0);
      orb.classList.toggle('left', n % 2 === 1);
      orb.classList.toggle('right', n % 2 !== 1);
    });
    const scan = spot.querySelector('.tour-scan');
    scan.replaceWith(scan.cloneNode());
    arm();
  }
  function arm() { clearTimeout(timer); if (!document.hidden) timer = setTimeout(() => show(index + 1), STEP_MS); }

  function begin() {
    back = document.activeElement;
    layer.hidden = false;
    open.hidden = true;
    page.forEach((n) => { n.inert = true; });
    document.documentElement.classList.add('is-touring');
    face ||= hologram(orb.querySelector('.holo'));
    face.speak(true);
    show(0);
    raf = requestAnimationFrame(follow);
    leave.focus({ preventScroll: true });
  }
  function end() {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    face?.speak(false);
    layer.hidden = true;
    open.hidden = false;
    target = null;
    page.forEach((n) => { n.inert = false; });
    document.documentElement.classList.remove('is-touring');
    back?.focus?.({ preventScroll: true });
  }

  open.hidden = false;
  open.addEventListener('click', begin);
  leave.addEventListener('click', end);
  addEventListener('keydown', (e) => {
    if (layer.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); end(); }
    if (e.key === 'Tab') { e.preventDefault(); leave.focus(); }
  });
  document.addEventListener('visibilitychange', () => { if (!layer.hidden) arm(); });
}
