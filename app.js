/* LongTail Lens — Solana long-tail analytics.
   Data: CoinGecko free public API (no key). https://www.coingecko.com/en/api
   Endpoints used:
     GET /coins/markets?category=solana-ecosystem (250 tokens, sparkline, 1h/24h/7d)
     GET /search/trending
     GET /coins/{id}            (ATH, supply, platforms.solana contract)
     GET /coins/{id}/market_chart?days=7|30
   No API key is sent anywhere. No backend. No placeholder data: if the
   live API is unreachable and there is no cache, the UI says so.
*/
'use strict';

var API = 'https://api.coingecko.com/api/v3';
var CACHE_KEY = 'ltl_markets_v1';
var WATCH_KEY = 'ltl_watch_v1';
var CACHE_TTL_MS = 90 * 1000;      // fresh for 90s; stale cache is still shown with a badge
var PAGE_SIZE = 50;

var STABLE_SYMBOLS = new Set(['usdt','usdc','usds','usde','usdg','pyusd','usd1','buidl','paxg','usdy','usyc','ousd','susde','wbtc','cbbtc','wsteth','weeth','eurc','eurt','syrupusdc','ustb','jaaa','xaut']);
var WRAPPED_SYMBOLS = new Set(['wsol','jitosol','bnsol','msol','bsol','stsol','jupsol','lstsol','hsol','jitosol','cgsol']);
var STABLE_IDS = new Set(['tether','usd-coin','usds','ethena-usde','global-dollar','paypal-usd','usd1-wlfi','blackrock-usd-institutional-digital-liquidity-fund','pax-gold','ethena-staked-usde','wrapped-bitcoin','coinbase-wrapped-btc','invesco-short-duration-us-government-securities-fund','janus-henderson-anemoy-aaa-clo-fund']);

var state = {
  tokens: [], trending: [], loadedAt: null, fromCache: false,
  movers: 'gainers', sort: 'mcap', cap: 'all', search: '',
  watchOnly: false, shown: PAGE_SIZE, detailId: null, chartDays: 7,
  wallet: null
};

function $(id){ return document.getElementById(id); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function num(x, d){ return (x == null || isNaN(x)) ? null : x; }

function fmtPrice(p){
  if (p == null || isNaN(p)) return '—';
  if (p >= 1000) return '$' + p.toLocaleString('en-US', {maximumFractionDigits: 2});
  if (p >= 1) return '$' + p.toLocaleString('en-US', {maximumFractionDigits: 4});
  if (p >= 0.01) return '$' + p.toFixed(4);
  if (p >= 0.0001) return '$' + p.toFixed(6);
  return '$' + p.toPrecision(3);
}
function fmtCompact(n){
  if (n == null || isNaN(n)) return '—';
  if (n >= 1e9) return '$' + (n/1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + (n/1e6).toFixed(2) + 'M';
  if (n >= 1e3) return '$' + (n/1e3).toFixed(1) + 'K';
  return '$' + n.toFixed(0);
}
function fmtPct(x){
  if (x == null || isNaN(x)) return '—';
  return (x >= 0 ? '+' : '') + x.toFixed(2) + '%';
}
function pctClass(x){ return (x == null || isNaN(x)) ? '' : (x >= 0 ? 'up' : 'down'); }

function toast(msg){
  var t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(t._timer); t._timer = setTimeout(function(){ t.hidden = true; }, 3200);
}

/* ---------- Health Score (transparent, computed live) ---------- */
function healthScore(t){
  var mcap = t.market_cap || 0, vol = t.total_volume || 0;
  var turnover = mcap > 0 ? vol / mcap : 0;
  var turnScore = Math.min(turnover / 0.30, 1) * 30;                    // 30 pts
  var chg7 = num(t.price_change_percentage_7d_in_currency, 2);
  var chg24 = num(t.price_change_percentage_24h, 2);
  var mom = 25;
  if (chg7 == null) mom = 12;
  else {
    mom = 25 - Math.max(0, Math.abs(chg7) - 30) * 0.5;
    if (chg24 != null && chg7 < -5 && chg24 > 20) mom -= 8;              // pump-against-downtrend
    if (chg24 != null && chg7 > 5 && chg24 < -20) mom -= 8;              // dump-against-uptrend
  }
  mom = Math.max(0, Math.min(25, mom));
  var athChg = num(t.ath_change_percentage, 2);
  var athScore = athChg == null ? 12 : Math.max(0, Math.min(25, 25 * (1 + athChg / 100)));
  var sizeScore = mcap >= 1e8 ? 20 : mcap >= 1e7 ? 15 : mcap >= 1e6 ? 10 : 5;
  return Math.round(turnScore + mom + athScore + sizeScore);
}
function scoreBand(s){ return s >= 70 ? ['Strong','score-strong'] : s >= 45 ? ['Watch','score-watch'] : ['Fragile','score-fragile']; }

/* ---------- Filtering ---------- */
function isLongTail(t){
  if (!t || t.market_cap == null) return false;
  if (STABLE_IDS.has(t.id)) return false;
  var sym = String(t.symbol || '').toLowerCase();
  if (STABLE_SYMBOLS.has(sym)) return false;
  if (WRAPPED_SYMBOLS.has(sym)) return false;   // wrapped SOL / liquid-staking SOL: not the long tail
  if (t.total_volume == null || t.total_volume <= 0) return false;  // not trading at all (e.g. tokenised funds)
  // Generic stable-peg heuristic: ~$1 and almost no 24h move.
  var p = t.current_price, c = t.price_change_percentage_24h;
  if (p != null && p > 0.98 && p < 1.02 && c != null && Math.abs(c) < 0.1) return false;
  return true;
}
function capBand(t){
  var m = t.market_cap || 0;
  return m < 1e7 ? 'micro' : m < 1e8 ? 'small' : m < 1e9 ? 'mid' : 'large';
}
function getWatch(){
  try { return new Set(JSON.parse(localStorage.getItem(WATCH_KEY) || '[]')); }
  catch(e){ return new Set(); }
}
function setWatch(s){
  try { localStorage.setItem(WATCH_KEY, JSON.stringify(Array.from(s))); } catch(e){}
}
function filteredTokens(){
  var q = state.search.trim().toLowerCase();
  var watch = getWatch();
  var list = state.tokens.filter(function(t){
    if (state.watchOnly && !watch.has(t.id)) return false;
    if (state.cap !== 'all' && capBand(t) !== state.cap) return false;
    if (q && t.name.toLowerCase().indexOf(q) === -1 && t.symbol.toLowerCase().indexOf(q) === -1) return false;
    return true;
  });
  var key = state.sort;
  list.sort(function(a,b){
    if (key === 'chg24') return (b.price_change_percentage_24h||0) - (a.price_change_percentage_24h||0);
    if (key === 'chg7') return (b.price_change_percentage_7d_in_currency||0) - (a.price_change_percentage_7d_in_currency||0);
    if (key === 'vol') return (b.total_volume||0) - (a.total_volume||0);
    if (key === 'score') return healthScore(b) - healthScore(a);
    return (b.market_cap||0) - (a.market_cap||0);
  });
  return list;
}

/* ---------- Data loading ---------- */
function readCache(){
  try {
    var raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    var c = JSON.parse(raw);
    if (!c || !Array.isArray(c.tokens) || !c.tokens.length) return null;
    return c;
  } catch(e){ return null; }
}
function writeCache(tokens){
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({tokens: tokens, at: Date.now()})); } catch(e){}
}

async function fetchJSON(url){
  var res = await fetch(url, {headers: {'Accept': 'application/json'}});
  if (res.status === 429) { var e = new Error('rate-limited'); e.code = 429; throw e; }
  if (!res.ok) { var e2 = new Error('HTTP ' + res.status); e2.code = res.status; throw e2; }
  return res.json();
}

async function loadData(force){
  var badge = $('liveBadge'), badgeText = $('liveBadgeText');
  badge.classList.remove('live','stale'); badgeText.textContent = 'Updating…';
  var marketsUrl = API + '/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&sparkline=true&price_change_percentage=1h%2C24h%2C7d';
  try {
    var results = await Promise.all([
      fetchJSON(marketsUrl),
      fetchJSON(API + '/search/trending').catch(function(){ return null; })
    ]);
    var raw = results[0];
    state.tokens = raw.filter(isLongTail);
    state.trending = results[1] && results[1].coins ? results[1].coins.map(function(c){ return c.item; }) : [];
    state.loadedAt = Date.now(); state.fromCache = false;
    writeCache(state.tokens);
    badge.classList.add('live'); badgeText.textContent = 'Live · ' + new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
    renderAll();
  } catch(err){
    var cache = readCache();
    if (cache){
      state.tokens = cache.tokens; state.loadedAt = cache.at; state.fromCache = true;
      badge.classList.add('stale');
      badgeText.textContent = 'Cached ' + new Date(cache.at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
      toast(err.code === 429 ? 'CoinGecko free API rate limit — showing cached data, retry in a minute.' : 'Live update failed — showing cached data.');
      renderAll();
    } else {
      badge.classList.add('stale'); badgeText.textContent = 'Offline';
      $('recapText').textContent = 'Could not reach the CoinGecko API right now (' + (err.code === 429 ? 'free-tier rate limit' : 'network error') + '). No numbers are shown rather than invented ones — press Refresh to retry.';
      $('boardBody').innerHTML = '<tr><td colspan="10" class="muted">Live data unavailable. Check your connection and press Refresh.</td></tr>';
      $('moversGrid').innerHTML = '<p class="muted">Live data unavailable.</p>';
      $('trendingRow').innerHTML = '<p class="muted">Live data unavailable.</p>';
    }
  }
}

/* ---------- Rendering ---------- */
function renderAll(){
  renderStats(); renderRecap(); renderTrending(); renderMovers(); renderBoard();
  $('watchCount').textContent = String(getWatch().size);
}

function renderStats(){
  var sol = state.tokens.find(function(t){ return t.id === 'solana'; });
  var mcap = state.tokens.reduce(function(s,t){ return s + (t.market_cap||0); }, 0);
  var vol = state.tokens.reduce(function(s,t){ return s + (t.total_volume||0); }, 0);
  var ups = state.tokens.filter(function(t){ return (t.price_change_percentage_24h||0) > 0; }).length;
  var downs = state.tokens.filter(function(t){ return (t.price_change_percentage_24h||0) < 0; }).length;
  var scores = state.tokens.map(healthScore).sort(function(a,b){ return a-b; });
  var median = scores.length ? scores[Math.floor(scores.length/2)] : null;
  $('statSol').textContent = sol ? fmtPrice(sol.current_price) : '—';
  $('statSolChg').textContent = sol ? fmtPct(sol.price_change_percentage_24h) + ' in 24h' : '—';
  $('statSolChg').className = 'stat-sub ' + pctClass(sol ? sol.price_change_percentage_24h : null);
  $('statMcap').textContent = fmtCompact(mcap);
  $('statMcapCount').textContent = state.tokens.length + ' long-tail tokens tracked';
  $('statVol').textContent = fmtCompact(vol);
  $('statBreadth').textContent = ups + ' up · ' + downs + ' down';
  var breadthPct = state.tokens.length ? Math.round(ups / state.tokens.length * 100) : 0;
  $('statBreadthSub').textContent = breadthPct + '% of tracked tokens green in 24h';
  $('statHealth').textContent = median == null ? '—' : median + ' / 100';
}

function renderRecap(){
  if (!state.tokens.length) return;
  var sorted = state.tokens.slice().sort(function(a,b){ return (b.price_change_percentage_24h||0) - (a.price_change_percentage_24h||0); });
  var gainer = sorted[0], loser = sorted[sorted.length-1];
  var volLeader = state.tokens.slice().sort(function(a,b){ return (b.total_volume||0) - (a.total_volume||0); })[0];
  var ups = state.tokens.filter(function(t){ return (t.price_change_percentage_24h||0) > 0; }).length;
  var breadthPct = Math.round(ups / state.tokens.length * 100);
  var sol = state.tokens.find(function(t){ return t.id === 'solana'; });
  var scores = state.tokens.map(healthScore).sort(function(a,b){ return a-b; });
  var median = scores[Math.floor(scores.length/2)];
  var mood = breadthPct >= 60 ? 'a broad green day' : breadthPct >= 40 ? 'a mixed day' : 'a broad red day';
  var text = 'Solana long tail: ' + mood + ' — ' + ups + ' of ' + state.tokens.length + ' tracked tokens are up in 24h (' + breadthPct + '% breadth). ' +
    'Biggest gainer: ' + gainer.name + ' (' + gainer.symbol.toUpperCase() + ') ' + fmtPct(gainer.price_change_percentage_24h) + ' at ' + fmtPrice(gainer.current_price) + '. ' +
    'Biggest loser: ' + loser.name + ' (' + loser.symbol.toUpperCase() + ') ' + fmtPct(loser.price_change_percentage_24h) + '. ' +
    'Volume leader: ' + volLeader.name + ' with ' + fmtCompact(volLeader.total_volume) + ' traded in 24h. ' +
    'SOL is ' + fmtPrice(sol ? sol.current_price : null) + ' (' + fmtPct(sol ? sol.price_change_percentage_24h : null) + ' in 24h). ' +
    'Median Health Score is ' + median + '/100 — ' + (median >= 70 ? 'the tail looks strong' : median >= 45 ? 'worth watching, not chasing' : 'fragile: most tokens score low on turnover and distance from ATH') + '.' +
    (state.fromCache ? ' (From cached data — live update failed.)' : '');
  $('recapText').textContent = text;
  $('recapNote').textContent = state.fromCache
    ? 'Generated from cached CoinGecko data — press Refresh for live numbers.'
    : 'Generated just now from live CoinGecko data · ' + new Date(state.loadedAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) + '. Share it anywhere.';
}

function renderTrending(){
  var row = $('trendingRow');
  if (!state.trending.length){ row.innerHTML = '<p class="muted">No trending data right now.</p>'; return; }
  var solIds = new Set(state.tokens.map(function(t){ return t.id; }));
  row.innerHTML = '';
  state.trending.slice(0, 12).forEach(function(item){
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'trend-chip';
    var chg = item.data && item.data.price_change_percentage_24h ? item.data.price_change_percentage_24h.usd : null;
    b.innerHTML = '<img src="' + esc(item.thumb || '') + '" alt="" onerror="this.style.display=\'none\'">' +
      '<span><strong>' + esc(item.name) + '</strong> <span class="muted">' + esc(item.symbol) + '</span></span>' +
      (solIds.has(item.id) ? '<span class="sol-tag">◎ SOL</span>' : '') +
      '<span class="' + pctClass(chg) + '">' + fmtPct(chg) + '</span>';
    b.addEventListener('click', function(){ openDetail(item.id); });
    row.appendChild(b);
  });
}

function renderMovers(){
  var grid = $('moversGrid');
  var sorted = state.tokens.slice().sort(function(a,b){ return (b.price_change_percentage_24h||0) - (a.price_change_percentage_24h||0); });
  var list = state.movers === 'gainers' ? sorted.slice(0, 6) : sorted.slice(-6).reverse();
  grid.innerHTML = '';
  list.forEach(function(t){
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'mover';
    b.innerHTML = '<span class="mover-top"><img src="' + esc(t.image || '') + '" alt="" onerror="this.style.display=\'none\'">' +
      '<span><span class="mover-name">' + esc(t.name) + '</span><br><span class="mover-sym">' + esc(t.symbol) + ' · #' + (t.market_cap_rank || '—') + '</span></span></span>' +
      '<span class="mover-chg ' + pctClass(t.price_change_percentage_24h) + '">' + fmtPct(t.price_change_percentage_24h) + '</span>' +
      '<span class="mover-meta">' + fmtPrice(t.current_price) + ' · 7d ' + fmtPct(t.price_change_percentage_7d_in_currency) + ' · Vol ' + fmtCompact(t.total_volume) + '</span>';
    b.addEventListener('click', function(){ openDetail(t.id); });
    grid.appendChild(b);
  });
}

function drawSpark(canvas, prices, up){
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (!prices || prices.length < 2) return;
  var min = Math.min.apply(null, prices), max = Math.max.apply(null, prices);
  var range = (max - min) || 1;
  ctx.beginPath();
  prices.forEach(function(p, i){
    var x = (i / (prices.length - 1)) * (W - 4) + 2;
    var y = H - 4 - ((p - min) / range) * (H - 8);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = up ? '#4ade80' : '#f87171'; ctx.lineWidth = 1.6; ctx.stroke();
}

function renderBoard(){
  var list = filteredTokens();
  var body = $('boardBody');
  var watch = getWatch();
  var show = list.slice(0, state.shown);
  $('boardCount').textContent = 'Showing ' + show.length + ' of ' + list.length + ' tokens' + (state.fromCache ? ' (cached data)' : ' · live');
  $('loadMoreBtn').style.display = list.length > state.shown ? '' : 'none';
  if (!show.length){
    body.innerHTML = '<tr><td colspan="10" class="muted">No tokens match these filters. Try clearing the search or the watchlist filter.</td></tr>';
    return;
  }
  body.innerHTML = '';
  show.forEach(function(t, i){
    var score = healthScore(t);
    var band = scoreBand(score);
    var tr = document.createElement('tr');
    var spark = (t.sparkline_in_7d && t.sparkline_in_7d.price) || [];
    tr.innerHTML =
      '<td>' + (i + 1) + '</td>' +
      '<td><span class="token-cell"><img src="' + esc(t.image || '') + '" alt="" onerror="this.style.display=\'none\'">' +
      '<span><span class="token-name">' + esc(t.name) + '</span><br><span class="token-sym">' + esc(t.symbol) + ' · #' + (t.market_cap_rank || '—') + '</span></span></span></td>' +
      '<td class="num">' + fmtPrice(t.current_price) + '</td>' +
      '<td class="num ' + pctClass(t.price_change_percentage_24h) + '">' + fmtPct(t.price_change_percentage_24h) + '</td>' +
      '<td class="num ' + pctClass(t.price_change_percentage_7d_in_currency) + '">' + fmtPct(t.price_change_percentage_7d_in_currency) + '</td>' +
      '<td class="num">' + fmtCompact(t.total_volume) + '</td>' +
      '<td class="num">' + fmtCompact(t.market_cap) + '</td>' +
      '<td><canvas width="96" height="28" aria-hidden="true"></canvas></td>' +
      '<td class="num"><span class="score-badge ' + band[1] + '" title="' + band[0] + ' — see methodology">' + score + '</span></td>' +
      '<td><button type="button" class="star-btn' + (watch.has(t.id) ? ' on' : '') + '" aria-label="Toggle watchlist" title="Add to watchlist">' + (watch.has(t.id) ? '★' : '☆') + '</button></td>';
    var star = tr.querySelector('.star-btn');
    star.addEventListener('click', function(ev){
      ev.stopPropagation();
      var w = getWatch();
      if (w.has(t.id)) w.delete(t.id); else w.add(t.id);
      setWatch(w); $('watchCount').textContent = String(w.size);
      renderBoard();
    });
    tr.addEventListener('click', function(){ openDetail(t.id); });
    body.appendChild(tr);
    var cv = tr.querySelector('canvas');
    drawSpark(cv, spark, (t.price_change_percentage_7d_in_currency || 0) >= 0);
  });
}

/* ---------- Detail panel ---------- */
async function openDetail(id){
  state.detailId = id; state.chartDays = 7;
  document.querySelectorAll('#detailOverlay [data-days]').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-days') === '7'); });
  $('detailOverlay').hidden = false;
  document.body.style.overflow = 'hidden';
  $('detailName').textContent = 'Loading…';
  $('detailMeta').textContent = ''; $('detailStats').innerHTML = '';
  $('detailDesc').textContent = ''; $('detailLinks').innerHTML = '';
  $('detailContract').textContent = '—';
  $('detailChartNote').textContent = 'Loading chart…';
  var ctx = $('detailChart').getContext('2d'); ctx.clearRect(0, 0, 640, 220);
  var token = state.tokens.find(function(t){ return t.id === id; });
  try {
    var d = await fetchJSON(API + '/coins/' + encodeURIComponent(id) + '?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false');
    var md = d.market_data || {};
    var name = d.name || (token ? token.name : id);
    $('detailImg').src = (d.image && d.image.small) || (token ? token.image : '');
    $('detailName').textContent = name + ' (' + String(d.symbol || (token ? token.symbol : '')).toUpperCase() + ')';
    $('detailMeta').textContent = 'Rank #' + (d.market_cap_rank || (token ? token.market_cap_rank : '—')) + ' · CoinGecko: ' + d.id;
    var score = token ? healthScore(token) : null;
    var band = score == null ? null : scoreBand(score);
    $('detailScore').textContent = score == null ? '—' : score + ' · ' + band[0];
    $('detailScore').className = 'score-badge ' + (band ? band[1] : '');
    var cur = md.current_price ? md.current_price.usd : (token ? token.current_price : null);
    $('detailStats').innerHTML =
      statHtml('Price', fmtPrice(cur)) +
      statHtml('24h', fmtPct(md.price_change_percentage_24h)) +
      statHtml('7d', fmtPct(md.price_change_percentage_7d)) +
      statHtml('Market cap', fmtCompact(md.market_cap ? md.market_cap.usd : (token ? token.market_cap : null))) +
      statHtml('24h volume', fmtCompact(md.total_volume ? md.total_volume.usd : (token ? token.total_volume : null))) +
      statHtml('ATH', fmtPrice(md.ath ? md.ath.usd : null)) +
      statHtml('ATH change', fmtPct(md.ath_change_percentage ? md.ath_change_percentage.usd : null)) +
      statHtml('Circulating', md.circulating_supply ? Number(md.circulating_supply).toLocaleString('en-US') : '—');
    var desc = (d.description && d.description.en) ? d.description.en.replace(/<[^>]*>/g, '') : '';
    $('detailDesc').textContent = desc ? desc.slice(0, 420) + (desc.length > 420 ? '…' : '') : 'No description on CoinGecko for this token.';
    var links = d.links || {};
    var linkHtml = '';
    if (d.id) linkHtml += '<a href="https://www.coingecko.com/en/coins/' + esc(d.id) + '" target="_blank" rel="noopener">CoinGecko ↗</a>';
    var contract = d.platforms && d.platforms.solana ? d.platforms.solana : null;
    if (contract){
      linkHtml += '<a href="https://solscan.io/token/' + esc(contract) + '" target="_blank" rel="noopener">Solscan ↗</a>';
      linkHtml += '<a href="https://dexscreener.com/solana/' + esc(contract) + '" target="_blank" rel="noopener">DexScreener ↗</a>';
    }
    if (links.homepage && links.homepage[0]) linkHtml += '<a href="' + esc(links.homepage[0]) + '" target="_blank" rel="noopener">Website ↗</a>';
    if (links.twitter_screen_name) linkHtml += '<a href="https://x.com/' + esc(links.twitter_screen_name) + '" target="_blank" rel="noopener">X ↗</a>';
    $('detailLinks').innerHTML = linkHtml || '<span class="muted">No external links on CoinGecko.</span>';
    $('detailContract').textContent = contract || 'No Solana contract listed on CoinGecko for this token.';
    loadDetailChart(id);
  } catch(err){
    $('detailName').textContent = token ? token.name : id;
    $('detailChartNote').textContent = 'Could not load full details — the free API may be rate-limited. Try again in a minute.';
  }
}
function statHtml(label, value){
  return '<div class="stat"><span class="stat-label">' + esc(label) + '</span><strong style="font-size:1rem">' + esc(value) + '</strong></div>';
}
async function loadDetailChart(id){
  var note = $('detailChartNote');
  note.textContent = 'Loading ' + state.chartDays + '-day chart…';
  try {
    var d = await fetchJSON(API + '/coins/' + encodeURIComponent(id) + '/market_chart?vs_currency=usd&days=' + state.chartDays);
    var prices = (d.prices || []).map(function(p){ return p[1]; });
    if (!prices.length){ note.textContent = 'No chart data available for this token.'; return; }
    var cv = $('detailChart');
    drawSpark(cv, prices, prices[prices.length-1] >= prices[0]);
    var first = prices[0], last = prices[prices.length-1];
    note.textContent = 'Price ' + fmtPrice(first) + ' → ' + fmtPrice(last) + ' over ' + state.chartDays + ' days (' + fmtPct((last-first)/first*100) + ') · Data: CoinGecko API';
  } catch(err){
    note.textContent = 'Chart failed to load — free API rate limit or network error. Try again in a minute.';
  }
}
function closeDetail(){
  $('detailOverlay').hidden = true;
  document.body.style.overflow = '';
  state.detailId = null;
}

/* ---------- Phantom wallet (optional, no transaction, no cost) ---------- */
async function connectPhantom(){
  var btn = $('phantomBtn');
  var solana = window.solana;
  if (!solana || !solana.isPhantom){
    window.open('https://phantom.app/', '_blank', 'noopener');
    toast('Phantom not detected in this browser — opened phantom.app to install it (free).');
    return;
  }
  try {
    var resp = await solana.connect();
    state.wallet = resp.publicKey.toString();
    btn.textContent = '◎ ' + state.wallet.slice(0, 4) + '…' + state.wallet.slice(-4);
    toast('Phantom connected: ' + state.wallet.slice(0, 4) + '…' + state.wallet.slice(-4) + '. No transaction was made.');
  } catch(err){
    toast('Phantom connection was cancelled.');
  }
}

/* ---------- Events ---------- */
function bindEvents(){
  $('refreshBtn').addEventListener('click', function(){ loadData(true); });
  $('copyRecapBtn').addEventListener('click', function(){
    var text = $('recapText').textContent;
    function done(){ toast('Recap copied — paste it anywhere.'); }
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done, function(){ fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  });
  function fallbackCopy(text){
    var ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch(e){}
    document.body.removeChild(ta);
  }
  document.querySelectorAll('[data-movers]').forEach(function(b){
    b.addEventListener('click', function(){
      state.movers = b.getAttribute('data-movers');
      document.querySelectorAll('[data-movers]').forEach(function(x){ x.classList.toggle('active', x === b); });
      renderMovers();
    });
  });
  $('searchInput').addEventListener('input', function(){ state.search = this.value; state.shown = PAGE_SIZE; renderBoard(); });
  $('capFilter').addEventListener('change', function(){ state.cap = this.value; state.shown = PAGE_SIZE; renderBoard(); });
  $('sortSelect').addEventListener('change', function(){ state.sort = this.value; renderBoard(); });
  $('watchOnly').addEventListener('change', function(){ state.watchOnly = this.checked; state.shown = PAGE_SIZE; renderBoard(); });
  $('loadMoreBtn').addEventListener('click', function(){ state.shown += PAGE_SIZE; renderBoard(); });
  $('detailClose').addEventListener('click', closeDetail);
  $('detailOverlay').addEventListener('click', function(e){ if (e.target === this) closeDetail(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeDetail(); });
  document.querySelectorAll('#detailOverlay [data-days]').forEach(function(b){
    b.addEventListener('click', function(){
      state.chartDays = Number(b.getAttribute('data-days'));
      document.querySelectorAll('#detailOverlay [data-days]').forEach(function(x){ x.classList.toggle('active', x === b); });
      if (state.detailId) loadDetailChart(state.detailId);
    });
  });
  $('copyContractBtn').addEventListener('click', function(){
    var text = $('detailContract').textContent;
    if (!text || text.indexOf('No Solana') === 0) return;
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){ toast('Contract address copied.'); });
    }
  });
  $('phantomBtn').addEventListener('click', connectPhantom);
  if (window.solana && window.solana.isPhantom){
    $('phantomBtn').textContent = 'Connect Phantom';
  }
}

bindEvents();
loadData(false);
