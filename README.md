# LongTail Lens — Solana Long-Tail Analytics

**Is the Solana long tail *actually* alive today?**

LongTail Lens is a live analytics dashboard for the Solana long tail, built for the
[CoinGecko × Superteam Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail)
(Analytics, Data & Media track, Dec 1–15 2026). It turns live CoinGecko data into
three things a price list can't give you: **market breadth**, **top movers**, and a
**transparent Health Score** for every token — plus a daily recap that is auto-written
from the numbers and ready to share.

![Dashboard overview](screenshots/desktop-top.png)
![Long-tail board](screenshots/desktop-board.png)

![Token detail with 7-day chart](screenshots/desktop-detail.png)
![Mobile layout](screenshots/mobile-top.png)

*Screenshots taken Dec 10 2026 with live CoinGecko data (SOL $59.20, 190 tokens tracked,
24% breadth). Numbers change every minute — open the live app to see today's.*

## Live demo

**https://zhuyinghao123.github.io/longtail-lens/** (GitHub Pages, free)

## What it does

- **Market overview** — SOL price, total long-tail market cap, 24h volume, market breadth
  (how many tracked tokens are up vs down), and the median Health Score.
- **Daily recap, auto-written** — a paragraph generated from the live numbers
  (breadth, biggest gainer/loser, volume leader, SOL, median score) with a one-tap
  **Copy recap** button, so the insight is shareable.
- **Trending now** — CoinGecko trending searches, with Solana tokens marked ◎.
- **Top movers (24h)** — gainers / losers toggle, with price, 7d change and volume.
- **Long-tail board** — 190+ Solana-ecosystem tokens with search, market-cap band
  filter (Micro / Small / Mid / Large), sorting (market cap, 24h, 7d, volume, Health
  Score), 7d sparklines, and a Health Score badge on every row.
  Stablecoins, wrapped assets, liquid-staking SOL, tokenised funds and zero-volume
  tokens are excluded — this board is the long tail, not the pegged stuff.
- **Token detail** — click any row: 7d / 30d price chart, ATH, supply, description,
  links (CoinGecko, Solscan, DexScreener, project site, X) and the Solana contract
  address with a copy button.
- **Watchlist** — star any token; it persists in your browser (localStorage).
- **Connect Phantom (optional, free, no transaction)** — connects your Solana wallet
  and shows your address; the app never asks for a signature or a payment.
- **Honest offline state** — if the free CoinGecko API is unreachable or rate-limited,
  the app shows cached data with a “Cached” badge, or says so plainly. It never
  invents numbers.

## How the Health Score works (0–100)

| Component | Points | Rule |
|---|---|---|
| Turnover | 30 | 24h volume ÷ market cap; 30%+ turnover earns full points |
| Momentum | 25 | 7d change in a healthy band earns full points; violent swings lose points; a 24h spike against a negative 7d trend loses more (pump-and-dump shape) |
| Distance from ATH | 25 | The closer to all-time high, the higher the score |
| Size | 20 | >$100M = 20, $10–100M = 15, $1–10M = 10, <$1M = 5 |

**70+ Strong · 45–69 Watch · below 45 Fragile.** The score is a screening lens,
not financial advice, and it is computed in your browser from live numbers.

## How CoinGecko API is used

Free public API — **no API key, no paid plan, no `.env` secrets**.
Two calls on load, one per detail view:

| Endpoint | Used for |
|---|---|
| `GET /coins/markets?category=solana-ecosystem&per_page=250&sparkline=true&price_change_percentage=1h,24h,7d` | Board, stats, breadth, movers, recap, Health Score |
| `GET /search/trending` | Trending strip (cross-checked against the Solana list) |
| `GET /coins/{id}` | Detail panel: ATH, supply, description, `platforms.solana` contract address |
| `GET /coins/{id}/market_chart?days=7\|30` | Detail price chart |

Results are cached in the browser for 90 seconds to stay well inside the free
rate limit. The CoinGecko **onchain** endpoints (new pools, pool lists) require a
paid API key, so this build deliberately does not use them. Market data is
attributed to CoinGecko wherever it is shown, per the
[CoinGecko attribution guide](https://brand.coingecko.com/).

## How Solana is used

- Every token tracked is a **Solana-ecosystem asset** (CoinGecko `solana-ecosystem`
  category); contract addresses come from CoinGecko's `platforms.solana` field and
  link out to [Solscan](https://solscan.io).
- **Phantom wallet connect** — optional, in-browser, no transaction, no cost.
- Copy any token's Solana contract address from its detail panel.
- The Health Score's turnover component is a proxy for onchain trading activity
  (volume vs market cap) — a token nobody trades scores near zero.

## Run it locally

No build step, no dependencies, no keys. Any static server works:

```bash
git clone https://github.com/zhuyinghao123/longtail-lens.git
cd longtail-lens
python3 -m http.server 8000
# open http://localhost:8000/
```

Or just open `index.html` directly in a browser (the CoinGecko API allows
cross-origin requests, so it works from `file://` too).

To publish the live demo, enable GitHub Pages on the repo (Settings → Pages →
Deploy from branch → `main` / root). The live URL is then
`https://zhuyinghao123.github.io/longtail-lens/`.

## Files

| File | What it is |
|---|---|
| `index.html` | Page structure, all sections, detail overlay |
| `styles.css` | Original dark theme, responsive (iPhone 17 Safari tested) |
| `app.js` | All logic: CoinGecko fetching, caching, scoring, filters, charts, Phantom |
| `.env.example` | Documents that no key is needed (free public API) |
| `screenshots/` | Screenshots used in this README |

## What was built from 1 Dec onwards

This is a new project, built Dec 10 2026 during the hackathon window — not a
feature added to an existing project. It is original work, not a reskin of
CoinGecko or of the Long Tail Builder Kit recipes (the kit's Analytics recipe is
a tokenised-stocks dashboard; this is a long-tail breadth / survival screen with
its own scoring, recap generator and board).

## Built by

Zhu Yinghao ([@zhuyinghao123](https://github.com/zhuyinghao123), Singapore) —
Superteam Earn profile: `zhuyinghao123`, X: [@waners885](https://x.com/waners885).

Market data by [CoinGecko API](https://www.coingecko.com/en/api). Not financial advice.
