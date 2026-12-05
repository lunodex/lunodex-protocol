// Proves both contract branches and that the gates catch planted faults.
// Every mutation reads the current record first, so it works whatever the register says today.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, ROOT } from './build.mjs';
import { runGates } from './gates.mjs';
import { register as current } from '../src/register.mjs';
import { stated } from '../src/template.mjs';
import { topSolana, pickPair, trendingRows, backoffDelay } from '../src/client/market-core.js';

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'luno-prove-'));
const clone = () => structuredClone(current);
// Public wrapped-SOL mint, used only as an address-shaped test value in throwaway builds.
const SAMPLE = stated(current.contract) ? current.contract.value : 'So11111111111111111111111111111111111111112';
let failed = 0, count = 0;
const check = (name, ok, note = '') => { count++; if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? `  (${note})` : ''}`); };

console.log('--- branches');
const branches = {
  absent: Object.assign(clone(), { contract: { state: 'absent', value: null } }),
  unconfirmed: Object.assign(clone(), { contract: { state: 'unconfirmed', value: SAMPLE } }),
  stated: Object.assign(clone(), { contract: { state: 'stated', value: SAMPLE }, x: { state: 'stated', value: 'https://x.com/example' }, github: { state: 'stated', value: 'https://github.com/example' } }),
};
for (const [name, register] of Object.entries(branches)) {
  const outDir = build({ register, outDir: path.join(work, name) });
  const results = runGates({ outDir, register, quiet: true });
  const bad = results.filter((r) => !r.ok);
  check(`branch ${name}: ${results.length - bad.length}/${results.length} gates`, !bad.length, bad.map((r) => `${r.name}: ${r.note}`).join('; '));
  const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  if (name === 'stated') check('branch stated: address shown, links live', html.includes(SAMPLE) && html.includes('href="https://x.com/example"') && html.includes('(@example)'));
  else check(`branch ${name}: address never shipped, socials inert`, !html.includes(SAMPLE) && !/<a class="social"/.test(html));
}

console.log('--- mutations (each must be caught)');
const base = build({ outDir: path.join(work, 'base') });
function mutate(name, gateName, apply) {
  const outDir = path.join(work, 'mutant');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.cpSync(base, outDir, { recursive: true });
  const register = clone();
  apply(outDir, register);
  const hit = runGates({ outDir, register, quiet: true }).find((r) => r.name.startsWith(gateName));
  check(`mutation ${name} -> ${gateName}`, !!hit && !hit.ok);
}
const edit = (dir, file, fn) => { const p = path.join(dir, file); const before = fs.readFileSync(p, 'utf8'); const after = fn(before); if (after === before) throw new Error(`anchor missed: ${file}`); fs.writeFileSync(p, after); };
const inject = (snippet) => (dir) => edit(dir, 'index.html', (s) => s.replace('</main>', `${snippet}</main>`));

mutate('logo deleted', 'dist', (d) => fs.rmSync(path.join(d, 'assets/luno-logo.png')));
mutate('logo path made absolute', 'logo: referenced', (d) => edit(d, 'index.html', (s) => s.replaceAll('src="assets/', 'src="/assets/')));
mutate('contract record flipped without rebuild', 'contract', (d, r) => { r.contract = stated(r.contract) ? { state: 'absent', value: null } : { state: 'stated', value: SAMPLE }; });
mutate('x record flipped without rebuild', 'links', (d, r) => { r.x = stated(r.x) ? { state: 'absent', value: null } : { state: 'stated', value: 'https://x.com/example' }; });
mutate('rogue external link', 'links', inject('<a href="https://example.org/">x</a>'));
mutate('rogue Solana address', 'addresses', inject('<p>Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB</p>'));
mutate('rogue EVM address', 'addresses', inject('<p>0x52908400098527886E0F7030069857D2E4169EE7</p>'));
mutate('date on page', 'dates', inject('<p>as of today</p>'));
mutate('clock API', 'dates', (d) => edit(d, 'assets/app.js', (s) => s + '\nnew Date();\n'));
mutate('colour literal', 'palette: literals', (d) => edit(d, 'assets/styles.css', (s) => s + '\n.z { color: #ff00aa; }\n'));
mutate('ch unit', 'css', (d) => edit(d, 'assets/styles.css', (s) => s + '\n.z { width: 40ch; }\n'));
mutate('social label added', 'social', (d) => edit(d, 'index.html', (s) => s.replace('<div class="socials">', '<div class="socials">Follow')));
mutate('reduced-motion removed', 'motion', (d) => edit(d, 'assets/styles.css', (s) => s.replaceAll('animation: none !important', 'animation: inherit')));
mutate('unused keyframes', 'keyframes', (d) => edit(d, 'assets/styles.css', (s) => s + '\n@keyframes orphan { to { opacity: 0; } }\n'));

console.log('--- market logic');
const boosts = [{ chainId: 'base', tokenAddress: 'b', totalAmount: 999 }, ...Array.from({ length: 14 }, (_, i) => ({ chainId: 'solana', tokenAddress: `t${i}`, totalAmount: i }))];
const top = topSolana(boosts);
check('top list: solana only, ten, by amount', top.length === 10 && top[0].tokenAddress === 't13' && top.every((b) => b.chainId === 'solana'));
const pairs = [{ chainId: 'solana', baseToken: { address: 'o' }, volume: { h24: 5 } }, { chainId: 'solana', baseToken: { address: 'o' }, volume: { h24: 50 } }, { chainId: 'solana', baseToken: { address: 'other' }, volume: { h24: 500 } }];
check('own pair: highest 24h volume', pickPair(pairs, 'o').volume.h24 === 50);
const tokens = top.map((b) => ({ address: b.tokenAddress }));
check('dedup: own token removed from rows 2-10', trendingRows(tokens, 't13').length === 9 && !trendingRows(tokens, 't13').some((t) => t.address === 't13'));
check('no contract: nine trending rows', trendingRows(tokens, null).length === 9 && trendingRows(tokens, null)[0].address === 't13');
check('backoff: doubles and caps at poll interval', backoffDelay(0) === 60000 && backoffDelay(1) === 4000 && backoffDelay(2) === 8000 && backoffDelay(9) === 60000);

fs.rmSync(work, { recursive: true, force: true });
console.log(`\nproofs: ${count - failed}/${count} passed`);
process.exitCode = failed ? 1 : 0;
