# Submit — LongTail Lens to Superteam Earn

## Track

**Long Tail: Analytics, Data & Media with CoinGecko Data**
https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data

## Deadline — verified Dec 10 2026

- **15 Dec 2026, 23:59 UTC = 16 Dec 2026, 07:59 Singapore time (UTC+8)**
- Results: 22 Dec 2026
- Source: Superteam listing + Long Tail Builder Kit (“Submit on Superteam Earn
  before 15 Dec 2026, 23:59 UTC”). The listing page's own countdown pointed to
  the same moment (~16 Dec 08:00 SGT); treat **16 Dec 07:59 SGT** as the hard stop
  and submit at least a few hours early — the free CoinGecko API can rate-limit
  at busy times.

## Prizes (this track, verified from the listing)

- 1st: $3,000 USDC + 1-year CoinGecko API Lite plan (worth $5,988) = $8,988 total value
- 2nd: $2,000 USDC + Lite plan ($5,988) = $7,988
- 3rd: $1,250 USDC + Lite plan ($5,988) = $7,238
- 4th / 5th: 1-year CoinGecko API Analyst plan (worth $1,548) — no cash
- USDC is paid by Superteam through Earn to the winner's Solana wallet.

## What the submission form needs

(from the listing, “What to submit”)

- [ ] **Live app link:** https://zhuyinghao123.github.io/longtail-lens/
      (enable GitHub Pages first — see “Publish” below)
- [ ] **Public GitHub repo:** https://github.com/zhuyinghao123/longtail-lens
- [ ] **Demo video, up to 3 minutes** (YouTube, Loom or X, viewable by anyone
      with the link) — **NOT DONE YET, see script below**
- [ ] README with setup steps + `.env.example` (done), “How CoinGecko API is
      used” (done), “How Solana is used” (done), 2–4 screenshots (done, in
      `screenshots/`)

## Publish (2 minutes, free)

1. Create the repo (see “Push the code” below) — or open the repo on GitHub.
2. Settings → Pages → Build and deployment → Deploy from a branch → branch
   `main`, folder `/ (root)` → Save.
3. Wait ~1 minute, open https://zhuyinghao123.github.io/longtail-lens/ and
   confirm it loads live data (green “Live” badge, top right).

## Push the code

**Status Dec 10 23:41 SGT: the repo could NOT be created by the agent.**
GitHub is connected as zhuyinghao123 (verified via the GitHub connector), but
`create_repository` returns `403 Resource not accessible by integration` — the
Muse GitHub App installation does not have repository-creation permission.
No repo was created and nothing was pushed. The complete, tested code is ready
in `~/workspace/goals/long-tail-hackathon/`. Create the repo by hand (2 min):

1. On GitHub: https://github.com/new — Repository name `longtail-lens`,
   Description: `LongTail Lens — Solana long-tail analytics (CoinGecko x Superteam Long Tail hackathon, Analytics track)`, **Public**, do NOT tick
   “Add a README” (the code already has one) → Create repository.
2. From this folder:

```bash
cd ~/workspace/goals/long-tail-hackathon
git init
git add .
git commit -m "LongTail Lens — Solana long-tail analytics (Long Tail hackathon, Analytics track)"
git branch -M main
git remote add origin https://github.com/zhuyinghao123/longtail-lens.git
git push -u origin main
```

3. **Screenshots are binary PNGs** — `git push` from the command line above
   includes them (they are already in the folder). If you push via the GitHub
   web UI instead, drag the four files from `screenshots/` into the repo's
   `screenshots/` folder after the first push.
4. Then enable Pages (next section) and verify the live link.

## Demo video — 90-second script (record on iPhone, free)

Record the live GitHub Pages site with iPhone screen recording (no facecam
needed). Talk through this, in English, under 3 minutes:

1. **(0:00–0:15)** “LongTail Lens answers one question: is the Solana long tail
   actually alive today? It uses live CoinGecko data — no key, free public API.”
2. **(0:15–0:40)** Show the top stats and the auto-written daily recap; tap
   “Copy recap”. “Breadth tells you if the move is real — today 45 of 190
   tokens are up, so it's a broad red day, not one token pumping.”
3. **(0:40–1:05)** Scroll the board, use search (“bonk”) and the Micro-cap
   filter. “Every token gets a Health Score — turnover, momentum, distance from
   ATH, size — the formula is on the page, nothing is hidden.”
4. **(1:05–1:25)** Tap a token, show the 7d/30d chart, Solscan link and the
   copyable Solana contract address. Tap “Connect Phantom” (optional).
5. **(1:25–1:30)** “Live at zhuyinghao123.github.io/longtail-lens, code on
   GitHub, built Dec 10 with the free CoinGecko API.”

Upload to YouTube (unlisted is fine) or Loom, paste the link in the Superteam
submission form.

## Judging criteria (from the listing) — how this entry maps

- **Usefulness:** a trader/researcher checks breadth + Health Score before
  chasing a pump; the recap is shareable daily content.
- **CoinGecko data at work:** the whole product is driven by 4 free endpoints
  (markets, trending, coin detail, market_chart); no hard-coded data anywhere.
- **Execution:** no build step, no keys; a judge runs it from the README in
  under a minute; tested end-to-end with live data Dec 10 (see test notes in
  the agent report: 190 tokens, detail chart, search filter, mobile layout).
- **Solana integration:** Solana-ecosystem data throughout, contract addresses
  from `platforms.solana`, Solscan links, optional Phantom connect.
- **Design and demo:** original dark theme (not a CoinGecko copy), mobile-first,
  3-minute story in the video script above.

## Zero-cost check

- CoinGecko: free public API, no key, no paid plan. (The complimentary Analyst
  key form closed Dec 12 23:59 UTC and was not needed.)
- Hosting: GitHub Pages, free. Repo: public, free. Video: iPhone screen
  recording + YouTube/Loom free tier. No money spent, nothing to pay to enter.
