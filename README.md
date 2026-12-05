# LUNO

**Think aloud. LUNO moves.**

[![Live site](https://img.shields.io/badge/live-lunodex.fun-blue)](https://lunodex.fun)
![Chain](https://img.shields.io/badge/chain-Solana-blueviolet)

**Contract address (CA):** _not yet announced_

## Overview

LUNO is an AI companion concept that turns plain speech into computer actions. This repository holds the project website, including a live board of boosted Solana tokens.

## Features

- Contract slot at the top of the page, inert until an official address is recorded
- Live Solana board and ticker fed by DexScreener, refreshed every minute while the tab is visible
- Pinned home-token row that reads DexScreener and pump.fun in parallel once an address exists
- Interactive walkthroughs of the intended voice flow and its guardrails
- Animated WebGL rendering of the emblem with voice bars, falling back to the still logo
- Optional silent guided walk through the page, started by the visitor
- Spring-based reveals, parallax, spotlight hover and a full reduced-motion fallback
- Static output with no third-party runtime packages

## Development

Requires Node.js 20 or newer.

```
npm run build    # writes dist/ and runs the release gates
npm run prove    # builds every contract branch and checks that planted faults are caught
npm run serve    # previews dist/ on localhost
```

External facts (contract, social links, app download, market sources) live in `src/register.mjs`. Each record carries a state of `stated`, `absent` or `unconfirmed`; only `stated` records become active. Rebuild after editing.

## Links

- Website: [lunodex.fun](https://lunodex.fun)
- X: _not yet published_
- GitHub: _not yet published_
- Whitepaper: [docs/whitepaper.md](docs/whitepaper.md)

## License

[MIT](LICENSE)
