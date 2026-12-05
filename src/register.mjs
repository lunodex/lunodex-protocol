// Single register of external facts. One record per fact.
// state: 'stated' | 'absent' | 'unconfirmed'. Only 'stated' records become active.
// Social records store the URL only; handles are derived from it.

export const register = {
  name: { state: 'stated', value: 'LUNO' },
  domain: { state: 'stated', value: 'lunodex.fun' },
  chain: { state: 'stated', value: 'Solana', network: 'mainnet', chainId: 'solana' },
  rpc: { state: 'stated', value: 'https://solana-rpc.publicnode.com' },
  contract: { state: 'absent', value: null },
  x: { state: 'absent', value: null },
  github: { state: 'absent', value: null },
  app: { state: 'absent', value: null },
  market: {
    state: 'stated',
    value: {
      boosts: 'https://api.dexscreener.com/token-boosts/top/v1',
      tokens: 'https://api.dexscreener.com/tokens/v1/solana/',
      pairsByToken: 'https://api.dexscreener.com/latest/dex/tokens/',
      pump: 'https://frontend-api.pump.fun/coins/',
    },
  },
};
