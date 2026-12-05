// Release gates. Each reads the current register at run time, so none assumes a particular state.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './build.mjs';
import { decode } from './lib/png.mjs';
import { LOGO, safeUrl, stated } from '../src/template.mjs';
import { register as current } from '../src/register.mjs';

const read = (p) => fs.readFileSync(p, 'utf8');
function walk(dir, skip = []) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (skip.includes(e.name) ? [] : e.isDirectory() ? walk(path.join(dir, e.name), skip) : [path.join(dir, e.name)]));
}
export function visibleText(html) {
  const attrs = [...html.replace(/<meta name="(viewport|theme-color)"[^>]*>/g, '').matchAll(/\s(?:aria-label|alt|title|content)="([^"]*)"/g)].map((m) => m[1]);
  const body = html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, '\n').replace(/<[^>]+>/g, '\n');
  return [...body.split('\n'), ...attrs].map((s) => s.trim()).filter(Boolean);
}
export function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out));
  return out;
}
const bootOf = (html) => JSON.parse(html.match(/<script type="application\/json" id="boot">([\s\S]*?)<\/script>/)[1]);
export function bigrams(text) {
  const set = new Set();
  for (const part of text.toLowerCase().replace(/[’]/g, "'").split(/[.!?;:,|·—()"“”\n/]+/)) {
    const w = part.match(/[a-z0-9']+/g) || [];
    for (let i = 1; i < w.length; i++) set.add(`${w[i - 1]} ${w[i]}`);
  }
  return set;
}

export function runGates({ outDir = path.join(ROOT, 'dist'), register = current, quiet = false } = {}) {
  const results = [];
  const gate = (name, fn) => {
    try { const note = fn(); results.push({ name, ok: true, note: note || '' }); }
    catch (e) { results.push({ name, ok: false, note: e.message }); }
  };
  const need = (cond, msg) => { if (!cond) throw new Error(msg); };
  const html = () => read(path.join(outDir, 'index.html'));
  const files = () => walk(outDir);
  const textFiles = () => files().filter((f) => /\.(html|js|css|svg)$/.test(f));
  const tag = (re, what) => { const m = html().match(re); need(m, `${what} not found`); return m[0]; };

  gate('dist: required files', () => {
    for (const f of ['index.html', LOGO, 'favicon.svg', 'assets/app.js', 'assets/styles.css', 'assets/tokens.css']) need(fs.existsSync(path.join(outDir, f)), `missing ${f}`);
  });
  gate('logo: valid RGBA PNG in dist', () => {
    const img = decode(fs.readFileSync(path.join(outDir, LOGO)));
    need(img.colourType === 6 && img.width === 640, 'unexpected logo format');
    let clear = 0, solid = 0;
    for (let i = 3; i < img.rgba.length; i += 4) { if (img.rgba[i] === 0) clear++; else if (img.rgba[i] > 200) solid++; }
    need(clear > 0 && solid > 20000, 'logo looks empty');
  });
  gate('logo: referenced by relative path', () => {
    const refs = [...html().matchAll(/<img[^>]*src="([^"]+)"/g)].map((m) => m[1]);
    need(refs.length >= 4, 'logo not referenced');
    for (const r of refs) { need(!/^(\/|[a-z]+:)/i.test(r), `non-relative image ${r}`); need(fs.existsSync(path.join(outDir, r)), `broken image ${r}`); }
  });
  gate('favicon: 32x32 pixel trace', () => {
    const s = read(path.join(outDir, 'favicon.svg'));
    need(/width="32" height="32" viewBox="0 0 32 32"/.test(s), 'wrong size');
    need((s.match(/<rect /g) || []).length > 80, 'not traced from pixels');
    need(/href="favicon\.svg"/.test(html()), 'not linked');
  });
  gate('contract: slot matches record', () => {
    const slot = tag(/<button[^>]*data-slot="ca"[^>]*>[\s\S]*?<\/button>/, 'CA slot');
    need(slot.includes(`data-state="${register.contract.state}"`), 'state attribute differs from record');
    if (stated(register.contract)) { need(slot.includes(`>${register.contract.value}<`), 'full address missing'); need(!/\sdisabled/.test(slot), 'stated slot is disabled'); }
    else need(/\sdisabled/.test(slot), 'unstated slot is not inert');
    need(html().indexOf('data-slot="ca"') < html().indexOf('<main'), 'slot is not at top of page');
  });
  gate('own row: matches contract record', () => {
    const row = tag(/<li class="row own"[\s\S]*?<\/li>/, 'own row');
    need(row.includes(`data-state="${register.contract.state}"`), 'row state differs');
    need(row.includes(`src="${LOGO}"`), 'brand logo missing from row');
    need(!/<a\b/.test(row), 'own row ships clickable before data');
    if (!stated(register.contract)) need(row.includes('· · · · ·'), 'placeholder missing');
  });
  gate('links: href only for stated records', () => {
    for (const key of ['x', 'github']) {
      const el = tag(new RegExp(`<(a|span)[^>]*data-social="${key}"[^>]*>`), key);
      const url = safeUrl(register[key]);
      if (url) need(el.startsWith('<a') && el.includes(`href="${url.href}"`), `${key} link missing`);
      else need(el.startsWith('<span') && !el.includes('href'), `${key} must be inert`);
    }
    for (const m of html().matchAll(/<(a|span)[^>]*\sdata-app\s[^>]*>/g)) need(safeUrl(register.app) ? m[1] === 'a' : !m[0].includes('href'), 'app link differs from record');
    const allowed = new Set([register.x, register.github, register.app].map((r) => safeUrl(r)?.href).filter(Boolean));
    for (const m of html().matchAll(/<a\b[^>]*href="(https?:[^"]+)"/g)) need(allowed.has(m[1]), `unregistered link ${m[1]}`);
  });
  gate('social: icons only, both present', () => {
    const block = tag(/<div class="socials">[\s\S]*?<\/div>/, 'socials');
    need((block.match(/<svg/g) || []).length === 2, 'two icons required');
    need(!block.replace(/<[^>]+>/g, '').trim(), 'text label inside socials');
  });
  gate('addresses: every address-shaped string is registered', () => {
    const known = new Set(strings(register));
    const shape = /(?<![A-Za-z0-9])(0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})(?![A-Za-z0-9])/g;
    for (const f of textFiles()) for (const m of read(f).matchAll(shape)) {
      const s = m[1];
      if (!s.startsWith('0x') && !(/\d/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s))) continue;
      if (stated(register.contract) && s === register.contract.value) continue;
      need(known.has(s), `unregistered address in ${path.basename(f)}: ${s}`);
    }
  });
  gate('palette: literals only in tokens file', () => {
    const src = walk(path.join(ROOT, 'src')).filter((f) => !f.endsWith('tokens.css') && !f.endsWith('register.mjs'));
      const targets = [...src, ...files().filter((f) => /assets[\\/](styles\.css|.*\.js)$/.test(f))];
    const lit = /(#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|\b(?:rgb|rgba|hsl|hsla|oklch)\()/;
    for (const f of targets) { const m = read(f).match(lit); need(!m, `colour literal ${m?.[0]} in ${path.basename(f)}`); }
  });
  gate('palette: provenance on every token', () => {
    const lines = read(path.join(ROOT, 'src', 'tokens.css')).split('\n').filter((l) => /--c-[\w-]+:\s*#/.test(l));
    need(lines.length > 10 && lines.every((l) => /\/\*.*(full|cut|slide|cover):/.test(l)), 'token without source comment');
  });
  gate('dates: none on the page', () => {
    const page = [...visibleText(html()), ...strings(bootOf(html()).copy)].join('\n');
    const bad = page.match(/\b(19|20)\d{2}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[:/]\d{2}\b|\bas of\b|\bchecked\b|\bupdated\b|\b(January|February|March|April|June|July|August|September|October|November|December)\b|©/i);
    need(!bad, `date or clock text: ${bad?.[0]}`);
    for (const f of files().filter((f) => f.endsWith('.js'))) need(!/new Date\b|Date\.now|toLocale(Date|Time)String|Intl\.DateTimeFormat/.test(read(f)), `clock API in ${path.basename(f)}`);
  });
  gate('css: no ch units', () => {
    for (const f of files().filter((f) => f.endsWith('.css'))) need(!/[\d.]ch\b/.test(read(f)), `ch unit in ${path.basename(f)}`);
  });
  gate('motion: reduced-motion fallbacks', () => {
    const css = read(path.join(outDir, 'assets/styles.css'));
    need(/prefers-reduced-motion: reduce[\s\S]*animation: none !important/.test(css), 'global fallback missing');
    need(/@keyframes ownPulse/.test(css) && /border-left: 2px solid var\(--color-accent\)/.test(css), 'own row styling missing');
    need(read(path.join(outDir, 'assets/motion.js')).includes('prefers-reduced-motion'), 'script fallback missing');
  });
  gate('keyframes: each one applied somewhere', () => {
    const css = files().filter((f) => f.endsWith('.css')).map((f) => read(f)).join('\n');
    const dead = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1])
      .filter((n) => !new RegExp(`animation(-name)?:\\s*${n}(?![\\w-])`).test(css));
    need(!dead.length, `unused keyframes: ${dead.join(', ')}`);
  });
  gate('market: gated by market record only', () => {
    const js = read(path.join(outDir, 'assets/market.js'));
    need(js.includes("register.market.state !== 'stated'"), 'market record not consulted');
    const boot = bootOf(html());
    need(JSON.stringify(boot.register.market) === JSON.stringify(register.market), 'market record not passed through');
    need((html().match(/class="row is-skeleton"/g) || []).length === (9), 'skeleton rows differ');
  });
  gate('copy: no shared 2-grams with reference', () => {
    const corpus = path.join(ROOT, '.internal', 'ref', 'bigrams.txt');
    if (!fs.existsSync(corpus)) return 'SKIPPED: local corpus not present';
    const ref = new Set(read(corpus).split('\n').filter(Boolean));
    const mine = bigrams([...visibleText(html()), ...strings(bootOf(html()).copy)].join('\n'));
    const hit = [...mine].filter((b) => ref.has(b));
    need(!hit.length, `${hit.length} shared: ${hit.join(' | ')}`);
    return `${mine.size} 2-grams compared with ${ref.size}`;
  });
  gate('hygiene: no assistant files or attribution', () => {
    need(!fs.existsSync(path.join(ROOT, 'CLAUDE.md')) && !fs.existsSync(path.join(ROOT, '.claude')), 'forbidden file present');
    for (const f of walk(ROOT, ['.internal', 'brand', 'reference', 'node_modules', '.git'])) {
      if (f.endsWith('.png') || f.endsWith('gates.mjs')) continue;
      need(!/claude|anthropic|co-authored-by|generated with|chatgpt|openai/i.test(read(f)), `attribution in ${path.relative(ROOT, f)}`);
    }
    need(/^\.internal\/$/m.test(read(path.join(ROOT, '.gitignore'))), '.internal/ not ignored');
  });
  gate('repo: required documents', () => {
    for (const f of ['README.md', 'docs/whitepaper.md', 'LICENSE']) need(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
    need(/MIT License/.test(read(path.join(ROOT, 'LICENSE'))) && /2026 LUNO/.test(read(path.join(ROOT, 'LICENSE'))), 'licence text wrong');
  });

  if (!quiet) {
    for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.note ? `  (${r.note})` : ''}`);
    console.log(`\ngates: ${results.filter((r) => r.ok).length}/${results.length} passed`);
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runGates().every((r) => r.ok) ? 0 : 1;
}
