// Pure market logic, shared by the browser and the build checks.
export const POLL_MS = 60000;

export function backoffDelay(failures) {
  if (failures <= 0) return POLL_MS;
  return Math.min(POLL_MS, 4000 * 2 ** (failures - 1));
}

export function topSolana(boosts, limit = 10) {
  const list = Array.isArray(boosts) ? boosts : [];
  const seen = new Set();
  return list
    .filter((b) => b && b.chainId === 'solana' && b.tokenAddress)
    .sort((a, b) => (Number(b.totalAmount) || 0) - (Number(a.totalAmount) || 0))
    .filter((b) => !seen.has(b.tokenAddress) && seen.add(b.tokenAddress))
    .slice(0, limit);
}

// Highest 24h volume first. Pairs quoting the token as base are preferred so price belongs to it.
export function pickPair(pairs, address) {
  const all = (Array.isArray(pairs) ? pairs : []).filter((p) => p && (!p.chainId || p.chainId === 'solana'));
  const base = all.filter((p) => p.baseToken && p.baseToken.address === address);
  const pool = base.length ? base : all;
  return [...pool].sort((a, b) => (Number(b.volume?.h24) || 0) - (Number(a.volume?.h24) || 0))[0] || null;
}

export function trendingRows(tokens, ownAddress) {
  return tokens.filter((t) => !ownAddress || t.address !== ownAddress).slice(0, 9);
}

const finite = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

export function figures(pair) {
  return {
    price: finite(pair?.priceUsd),
    change: finite(pair?.priceChange?.h24),
    volume: finite(pair?.volume?.h24),
    liquidity: finite(pair?.liquidity?.usd),
  };
}

export function httpsUrl(v) {
  if (typeof v !== 'string') return null;
  try { const u = new URL(v); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
}

export function logoChain(...candidates) {
  return candidates.filter(Boolean);
}

export const DASH = '—';

export function formatPrice(v) {
  if (v === null) return DASH;
  if (v >= 1000) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (v >= 1) return '$' + v.toFixed(3);
  if (v <= 0) return '$0';
  const zeros = Math.floor(-Math.log10(v));
  return '$' + v.toFixed(Math.min(14, zeros + 4));
}
export function formatChange(v) {
  if (v === null) return DASH;
  return (v > 0 ? '▲ +' : v < 0 ? '▼ ' : '') + v.toFixed(2) + '%';
}
export function formatUsd(v) {
  if (v === null) return DASH;
  for (const [n, s] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (v >= n) return '$' + (v / n).toFixed(2) + s;
  return '$' + v.toFixed(0);
}
export const FORMAT = { price: formatPrice, change: formatChange, volume: formatUsd, liquidity: formatUsd };
