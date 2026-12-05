// Minimal PNG reader/writer (8-bit, non-interlaced, RGB or RGBA) with premultiplied-alpha downscaling.
import zlib from 'node:zlib';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decode(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG');
  let i = 8, head = null;
  const idat = [];
  while (i < buf.length) {
    const n = buf.readUInt32BE(i);
    const type = buf.toString('ascii', i + 4, i + 8);
    const data = buf.subarray(i + 8, i + 8 + n);
    if (type === 'IHDR') head = { width: data.readUInt32BE(0), height: data.readUInt32BE(4), depth: data[8], colourType: data[9], interlace: data[12] };
    if (type === 'IDAT') idat.push(data);
    i += 12 + n;
  }
  if (!head || head.depth !== 8 || head.interlace || ![2, 6].includes(head.colourType)) throw new Error('unsupported PNG');
  const { width, height } = head;
  const bpp = head.colourType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[o + x - bpp] : 0;
      const b = y ? px[o + x - stride] : 0;
      const c = y && x >= bpp ? px[o + x - stride - bpp] : 0;
      let p = 0;
      if (f === 1) p = a;
      else if (f === 2) p = b;
      else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) {
        const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[o + x] = (line[x] + p) & 255;
    }
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let j = 0; j < width * height; j++) {
    rgba[j * 4] = px[j * bpp]; rgba[j * 4 + 1] = px[j * bpp + 1]; rgba[j * 4 + 2] = px[j * bpp + 2];
    rgba[j * 4 + 3] = bpp === 4 ? px[j * bpp + 3] : 255;
  }
  return { ...head, rgba };
}

export function alphaBox(img, threshold = 8) {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    if (img.rgba[(y * img.width + x) * 4 + 3] >= threshold) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function squareAround(box, pad) {
  const side = Math.round(Math.max(box.w, box.h) * (1 + pad * 2));
  return { x: Math.round(box.x + box.w / 2 - side / 2), y: Math.round(box.y + box.h / 2 - side / 2), w: side, h: side };
}

// Area-average resample in premultiplied space, so black fully-transparent pixels never bleed into edges.
export function resize(img, box, size) {
  const out = Buffer.alloc(size * size * 4);
  const sx = box.w / size, sy = box.h / size;
  for (let y = 0; y < size; y++) {
    const top = box.y + y * sy, bottom = top + sy;
    for (let x = 0; x < size; x++) {
      const left = box.x + x * sx, right = left + sx;
      let r = 0, g = 0, b = 0, a = 0, area = 0;
      for (let v = Math.floor(top); v < bottom; v++) {
        const wy = Math.min(v + 1, bottom) - Math.max(v, top);
        for (let u = Math.floor(left); u < right; u++) {
          const w = wy * (Math.min(u + 1, right) - Math.max(u, left));
          area += w;
          if (u < 0 || v < 0 || u >= img.width || v >= img.height) continue;
          const i = (v * img.width + u) * 4;
          const al = img.rgba[i + 3] * w;
          r += img.rgba[i] * al; g += img.rgba[i + 1] * al; b += img.rgba[i + 2] * al; a += al;
        }
      }
      const o = (y * size + x) * 4;
      if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); }
      out[o + 3] = Math.round(a / area);
    }
  }
  return { width: size, height: size, colourType: 6, rgba: out };
}

const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc(buf) { let c = 0xffffffff; for (const x of buf) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const len = Buffer.alloc(4), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
}

export function encode(img) {
  const { width, height, rgba } = img;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 1; // Sub filter
    for (let x = 0; x < stride; x++) raw[y * (stride + 1) + 1 + x] = (rgba[y * stride + x] - (x >= 4 ? rgba[y * stride + x - 4] : 0)) & 255;
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([SIG, chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
