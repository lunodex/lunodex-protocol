import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decode, encode, resize, alphaBox, squareAround } from './lib/png.mjs';
import { render, LOGO } from '../src/template.mjs';
import { register as current } from '../src/register.mjs';
import { copy } from '../src/copy.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LOGO_SOURCE = path.join(ROOT, 'brand', 'LOGO LUNO PNG...png'); // the transparent cut-out

let art = null;
function logoArt() {
  if (art) return art;
  const src = decode(fs.readFileSync(LOGO_SOURCE));
  const box = alphaBox(src);
  art = {
    logo: encode(resize(src, squareAround(box, 0.17), 640)),
    favicon: resize(src, squareAround(box, 0.02), 32),
  };
  return art;
}

export function token(css, name) {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`));
  if (!m) throw new Error(`token --${name} missing`);
  return m[1];
}

// One rect per horizontal run of the 32x32 grid sampled from the logo.
export function faviconSvg(grid, ground) {
  const hex = (v) => Math.min(255, Math.round(v / 8) * 8).toString(16).padStart(2, '0');
  const rects = [];
  for (let y = 0; y < 32; y++) {
    let x = 0;
    while (x < 32) {
      const at = (n) => {
        const i = (y * 32 + n) * 4, a = Math.round(grid.rgba[i + 3] / 32) / 8;
        return a <= 0 ? null : `fill="#${hex(grid.rgba[i])}${hex(grid.rgba[i + 1])}${hex(grid.rgba[i + 2])}"${a < 1 ? ` fill-opacity="${Math.min(1, a)}"` : ''}`;
      };
      const paint = at(x);
      let n = x + 1;
      while (n < 32 && at(n) === paint) n++;
      if (paint) rects.push(`<rect x="${x}" y="${y}" width="${n - x}" height="1" ${paint}/>`);
      x = n;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges"><rect width="32" height="32" rx="6" fill="${ground}"/>${rects.join('')}</svg>\n`;
}

export function build({ register = current, outDir = path.join(ROOT, 'dist') } = {}) {
  const tokens = fs.readFileSync(path.join(ROOT, 'src', 'tokens.css'), 'utf8');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  const { logo, favicon } = logoArt();
  // The logo is written into dist explicitly; index.html points at the same relative path.
  fs.writeFileSync(path.join(outDir, LOGO), logo);
  fs.writeFileSync(path.join(outDir, 'favicon.svg'), faviconSvg(favicon, token(tokens, 'c-bg')));
  fs.copyFileSync(path.join(ROOT, 'src', 'tokens.css'), path.join(outDir, 'assets', 'tokens.css'));
  fs.copyFileSync(path.join(ROOT, 'src', 'styles.css'), path.join(outDir, 'assets', 'styles.css'));
  fs.copyFileSync(path.join(ROOT, 'src', 'tour.css'), path.join(outDir, 'assets', 'tour.css'));
  for (const f of ['app.js', 'market.js', 'market-core.js', 'motion.js', 'hologram.js', 'tour.js']) fs.copyFileSync(path.join(ROOT, 'src', 'client', f), path.join(outDir, 'assets', f));
  fs.writeFileSync(path.join(outDir, 'index.html'), render(register, copy).replace('__THEME__', token(tokens, 'c-void')));
  return outDir;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = build();
  console.log(`built ${path.relative(ROOT, out)}/  contract=${current.contract.state}`);
}
