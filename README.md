# Metori

**Where beliefs become strength.**

[![Live site](https://img.shields.io/badge/live-metori.trade-0b1e35?style=flat-square)](https://metori.trade)

Metori is a trading desk on Elysium for people who hold a view: pick a side, cap the loss before you enter, and keep the rest of the move.

## Chain

| | |
|---|---|
| Network | Elysium |
| Chain ID | 99901 (`0x1863d`) |
| Currency | HYPE |
| RPC | https://rpc.elysium.kinetiq.xyz |
| Explorer | https://explorer.elysium.kinetiq.xyz |

## Contract address

`CA: not announced yet`

The address will appear in the bar at the top of the site the moment it exists. Treat any other address as unverified.

## Overview

A single-page site with a live market board for Elysium, a pinned seat for the Metori token, and the method in plain language. Market data is read from public sources and never depends on the contract address being known.

## Features

- Live Elysium board: ten busiest pools, ranked by 24h volume, polled every minute, paused while the tab is hidden
- Pinned first row for the Metori token (brand placeholder until the address is stated)
- Skeleton loading, count-up value changes, exponential back-off, last good data kept on failure
- Reduced-motion fallback for every animation

## Links

- Site: https://metori.trade
- X: not linked yet
- GitHub: not linked yet

## Develop

```bash
npm install
npm run dev      # local server
npm run build    # production output in dist/
```

Every external fact (chain, contract address, socials, market sources) lives in one record in `src/register.js`.

## License

MIT. See [LICENSE](LICENSE).
