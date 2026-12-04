const assets = [
  { pair: 'BTC / USDT', symbol: 'BTC', price: 68420.50, change: 6.84, high: 69150, low: 63900, vol: '$1.42B', series: [62100, 63400, 62900, 65100, 64800, 67200, 68420] },
  { pair: 'ETH / USDT', symbol: 'ETH', price: 3520.80, change: 4.12, high: 3590, low: 3340, vol: '$680M', series: [3320, 3380, 3340, 3410, 3460, 3495, 3520] },
  { pair: 'SOL / USDT', symbol: 'SOL', price: 188.45, change: 9.35, high: 192.4, low: 170.2, vol: '$410M', series: [164, 169, 173, 171, 180, 184, 188.45] },
  { pair: 'AAPL / USD', symbol: 'AAPL', price: 228.90, change: 1.85, high: 230.1, low: 224.0, vol: '$185M', series: [222, 223.5, 224, 225.2, 226.8, 227.4, 228.9] },
  { pair: 'NVDA / USD', symbol: 'NVDA', price: 142.30, change: -1.12, high: 146.2, low: 141.5, vol: '$290M', series: [145.5, 144.8, 144.2, 143.9, 143.0, 142.8, 142.3] },
  { pair: 'TSLA / USD', symbol: 'TSLA', price: 254.60, change: 3.45, high: 258.0, low: 245.1, vol: '$164M', series: [241, 244, 246, 245, 249, 252, 254.6] },
  { pair: 'XAU / USD', symbol: 'XAU', price: 2685.40, change: 0.92, high: 2694, low: 2658, vol: '$512M', series: [2652, 2658, 2664, 2669, 2675, 2680, 2685.4] },
  { pair: 'EUR / USD', symbol: 'EUR', price: 1.0842, change: -0.24, high: 1.089, low: 1.081, vol: '$890M', series: [1.088, 1.087, 1.086, 1.085, 1.085, 1.084, 1.0842] }
];

let selectedAssetIdx = parseInt(localStorage.getItem('vt_asset_v1') || '0', 10);
let timeframe = '24H';
let chartType = 'area';
let orderMode = 'MARKET';
let usdtBalance = parseFloat(localStorage.getItem('vt_bal_v1') || '14250');
let liveFeed = true;
const holdings = JSON.parse(localStorage.getItem('vt_hold_v1') || '{"BTC":0.085,"ETH":1.4,"SOL":12,"AAPL":0,"NVDA":0}');
const executions = JSON.parse(localStorage.getItem('vt_exec_v1') || '[{"side":"BUY","pair":"BTC / USDT","amount":"0.0850 BTC","total":"$5,815.74","mode":"MARKET"},{"side":"SELL","pair":"ETH / USDT","amount":"1.4000 ETH","total":"$4,928.00","mode":"LIMIT"}]');

function saveTradeState() {
  localStorage.setItem('vt_asset_v1', String(selectedAssetIdx));
  localStorage.setItem('vt_bal_v1', String(usdtBalance));
  localStorage.setItem('vt_hold_v1', JSON.stringify(holdings));
  localStorage.setItem('vt_exec_v1', JSON.stringify(executions));
}

function resetDemo() {
  localStorage.removeItem('vt_bal_v1');
  localStorage.removeItem('vt_hold_v1');
  localStorage.removeItem('vt_exec_v1');
  location.reload();
}

function toast(msg) {
  const t = document.getElementById('vtToast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

function selectAsset(idx) {
  selectedAssetIdx = idx;
  saveTradeState();
  renderAll();
}

function tradeFromMarkets(idx) {
  selectedAssetIdx = idx;
  saveTradeState();
  window.location.href = 'index.html';
}

function setTimeframe(tf) {
  timeframe = tf;
  document.querySelectorAll('[data-tf]').forEach((b) => b.classList.toggle('active', b.dataset.tf === tf));
  renderChart();
}

function setChartType(type) {
  chartType = type;
  document.getElementById('chartAreaBtn')?.classList.toggle('active', type === 'area');
  document.getElementById('chartCandleBtn')?.classList.toggle('active', type === 'candle');
  renderChart();
}

function setOrderMode(mode) {
  orderMode = mode;
  document.getElementById('modeMarketBtn')?.classList.toggle('active', mode === 'MARKET');
  document.getElementById('modeLimitBtn')?.classList.toggle('active', mode === 'LIMIT');
  const wrap = document.getElementById('limitPriceWrap');
  if (wrap) wrap.style.display = mode === 'LIMIT' ? 'block' : 'none';
  if (mode === 'LIMIT') document.getElementById('limitPriceInput').value = assets[selectedAssetIdx].price.toFixed(2);
}

function fillLimitPrice(price) {
  setOrderMode('LIMIT');
  document.getElementById('limitPriceInput').value = price.toFixed(2);
  toast('Limit price set to $' + price.toFixed(2));
}

function fillPct(pct) {
  const inp = document.getElementById('orderUsdInput');
  if (inp) inp.value = (usdtBalance * pct).toFixed(2);
}

function executeOrder(side) {
  const asset = assets[selectedAssetIdx];
  const usd = parseFloat(document.getElementById('orderUsdInput').value);
  if (!usd || usd <= 0) return toast('Enter a valid USD amount');
  const execPrice = orderMode === 'LIMIT'
    ? (parseFloat(document.getElementById('limitPriceInput').value) || asset.price)
    : asset.price;
  const units = usd / execPrice;

  if (side === 'BUY') {
    if (usd > usdtBalance) return toast('Insufficient USDT balance');
    usdtBalance -= usd;
    holdings[asset.symbol] = (holdings[asset.symbol] || 0) + units;
  } else {
    if ((holdings[asset.symbol] || 0) < units) return toast('Insufficient ' + asset.symbol + ' holdings');
    holdings[asset.symbol] -= units;
    usdtBalance += usd;
  }

  executions.unshift({ side, pair: asset.pair, amount: units.toFixed(4) + ' ' + asset.symbol, total: '$' + usd.toFixed(2), mode: orderMode });
  saveTradeState();
  toast(`${side} ${units.toFixed(4)} ${asset.symbol} filled`);
  renderAll();
}

function renderChart() {
  const box = document.getElementById('chartContainer');
  if (!box) return;
  const asset = assets[selectedAssetIdx];
  const factor = timeframe === '1H' ? 0.996 : timeframe === '1W' ? 0.97 : timeframe === '1M' ? 0.93 : 1;
  const pts = asset.series.map((v, i) => (i === asset.series.length - 1 ? asset.price : v * factor));
  const min = Math.min(...pts) * 0.995;
  const max = Math.max(...pts) * 1.005;
  const stroke = asset.change >= 0 ? '#00f5a0' : '#ff4d6d';

  if (chartType === 'candle') {
    const bars = pts.map((v, i) => {
      const prev = i > 0 ? pts[i - 1] : v * 0.996;
      const col = v >= prev ? '#00f5a0' : '#ff4d6d';
      const x = 35 + i * 68;
      const y1 = 185 - ((Math.max(v, prev) - min) / (max - min || 1)) * 155;
      const y2 = 185 - ((Math.min(v, prev) - min) / (max - min || 1)) * 155;
      return `<line x1="${x}" y1="${y1 - 8}" x2="${x}" y2="${y2 + 8}" stroke="${col}" stroke-width="2"/><rect x="${x - 10}" y="${y1}" width="20" height="${Math.max(8, y2 - y1)}" rx="3" fill="${col}"/>`;
    }).join('');
    box.innerHTML = `<svg viewBox="0 0 500 200" preserveAspectRatio="none">${bars}</svg>`;
    return;
  }

  const coords = pts.map((v, i) => `${(15 + (i * 470) / (pts.length - 1)).toFixed(1)},${(185 - ((v - min) / (max - min || 1)) * 155).toFixed(1)}`);
  const last = coords[coords.length - 1].split(',');
  box.innerHTML = `
    <svg viewBox="0 0 500 200" preserveAspectRatio="none">
      <defs><linearGradient id="vtAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${stroke}" stop-opacity="0.32"/><stop offset="100%" stop-color="${stroke}" stop-opacity="0"/></linearGradient></defs>
      <polygon points="15,195 ${coords.join(' ')} 485,195" fill="url(#vtAreaGrad)"/>
      <polyline points="${coords.join(' ')}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="5" fill="${stroke}"/>
    </svg>`;
}

function renderOrderBook() {
  const ob = document.getElementById('orderBook');
  if (!ob) return;
  const p = assets[selectedAssetIdx].price;
  const asks = [0.004, 0.0025, 0.001].map((d) => p * (1 + d));
  const bids = [0.001, 0.0025, 0.004].map((d) => p * (1 - d));
  ob.innerHTML = [
    ...asks.map((a) => `<div class="vt-ob-row vt-ob-ask" onclick="fillLimitPrice(${a})"><span>$${a.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span><span>${(Math.random() * 2 + 0.2).toFixed(3)}</span></div>`),
    `<div style="text-align:center; padding:4px 0; color:#8ca0cc; font-size:11px;">Spread &bull; $${(p * 0.002).toFixed(2)}</div>`,
    ...bids.map((b) => `<div class="vt-ob-row vt-ob-bid" onclick="fillLimitPrice(${b})"><span>$${b.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span><span>${(Math.random() * 2 + 0.2).toFixed(3)}</span></div>`)
  ].join('');
}

function renderMarkets() {
  const el = document.getElementById('marketsTable');
  if (!el) return;
  el.innerHTML = `
    <table class="vt-table">
      <thead><tr><th>Pair</th><th>Last Price</th><th>24h Change</th><th>24h High / Low</th><th>24h Volume</th><th>Action</th></tr></thead>
      <tbody>
        ${assets.map((a, i) => `
          <tr>
            <td><strong>${a.pair}</strong></td>
            <td>$${a.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td class="${a.change >= 0 ? 'vt-pos' : 'vt-neg'}">${a.change >= 0 ? '+' : ''}${a.change.toFixed(2)}%</td>
            <td style="color:#8ca0cc;">$${a.high.toLocaleString()} / $${a.low.toLocaleString()}</td>
            <td>${a.vol}</td>
            <td><button type="button" class="vt-tf-btn active" onclick="tradeFromMarkets(${i})">Trade &rarr;</button></td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

function renderPortfolio() {
  const el = document.getElementById('holdingsTable');
  if (!el) return;
  el.innerHTML = `
    <table class="vt-table">
      <thead><tr><th>Asset</th><th>Holdings</th><th>Est. Value (USD)</th></tr></thead>
      <tbody>
        <tr><td><strong>USDT (Cash)</strong></td><td>${usdtBalance.toFixed(2)}</td><td>$${usdtBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>
        ${assets.map((a) => {
          const qty = holdings[a.symbol] || 0;
          return `<tr><td><strong>${a.symbol}</strong></td><td>${qty.toFixed(4)}</td><td>$${(qty * a.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

function renderAll() {
  const hb = document.getElementById('headerBalance');
  if (hb) hb.textContent = '$' + usdtBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const sw = document.getElementById('assetSwitcher');
  if (sw) {
    sw.innerHTML = assets.map((a, i) => `
      <button type="button" class="vt-asset-pill ${i === selectedAssetIdx ? 'active' : ''}" onclick="selectAsset(${i})">
        <span>${a.symbol}</span>
        <span class="${a.change >= 0 ? 'vt-pos' : 'vt-neg'}" style="font-size:11.5px;">${a.change >= 0 ? '+' : ''}${a.change.toFixed(2)}%</span>
      </button>`).join('');
  }

  const asset = assets[selectedAssetIdx];
  const tp = document.getElementById('termPair');
  if (tp) tp.textContent = asset.pair;
  const tpr = document.getElementById('termPrice');
  if (tpr) tpr.textContent = '$' + asset.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const chgEl = document.getElementById('termChange');
  if (chgEl) {
    chgEl.textContent = (asset.change >= 0 ? '+' : '') + asset.change.toFixed(2) + '%';
    chgEl.className = asset.change >= 0 ? 'vt-pos' : 'vt-neg';
  }

  const ex = document.getElementById('executionsList');
  if (ex) {
    ex.innerHTML = executions.slice(0, 8).map((o) => `
      <div class="vt-exec-row">
        <span><strong class="${o.side === 'BUY' ? 'vt-pos' : 'vt-neg'}">${o.side}</strong> ${o.pair} <span style="color:#8ca0cc;">(${o.mode})</span></span>
        <span>${o.amount} &bull; <strong>${o.total}</strong></span>
      </div>`).join('');
  }

  renderChart();
  renderOrderBook();
  renderMarkets();
  renderPortfolio();
}

function toggleLiveFeed() {
  liveFeed = !liveFeed;
  const btn = document.getElementById('liveToggleBtn');
  if (btn) btn.textContent = liveFeed ? 'Live Feed: ON' : 'Live Feed: OFF';
}

const vtHero = document.getElementById('vtParallaxHero');
if (vtHero) {
  vtHero.addEventListener('mousemove', (e) => {
    const img = document.getElementById('vtHeroImg');
    if (!img) return;
    const x = (e.clientX / window.innerWidth - 0.5) * -16;
    const y = (e.clientY / window.innerHeight - 0.5) * -12;
    img.style.transform = `translate(${x}px, ${y}px) scale(1.04)`;
  });
}

function updateFeeTier(tier) {
  const tiers = {
    1: ['Tier 1 • Maker 0.04%', '30d Volume: $0 – $1M • Taker: 0.08%'],
    2: ['Tier 2 • Maker 0.02%', '30d Volume: $1M – $10M • Taker: 0.05%'],
    3: ['Tier 3 • Maker 0.00%', '30d Volume: $10M – $50M • Taker: 0.03%'],
    4: ['VIP • Maker -0.01% Rebate', '30d Volume: $50M+ • Taker: 0.015%']
  };
  const info = tiers[tier] || tiers[1];
  document.getElementById('feeTierLabel').textContent = info[0];
  document.getElementById('feeTierDesc').textContent = info[1];
}

function switchVtAuth(mode) {
  document.getElementById('vtTabIn')?.classList.toggle('active', mode === 'signin');
  document.getElementById('vtTabUp')?.classList.toggle('active', mode === 'signup');
  const nw = document.getElementById('vtNameWrap');
  if (nw) nw.style.display = mode === 'signup' ? 'block' : 'none';
  const btn = document.getElementById('vtAuthBtn');
  if (btn) btn.textContent = mode === 'signup' ? 'Open Trading Account' : 'Sign In to Terminal';
}

function handleVtAuth(e) {
  e.preventDefault();
  const email = document.getElementById('vtEmail').value.trim();
  const name = (document.getElementById('vtName')?.value || '').trim() || email.split('@')[0];
  localStorage.setItem('vt_trader', JSON.stringify({ name, email }));
  document.getElementById('vtAuthMsg').textContent = `Authenticated as ${name}. Opening desk...`;
  setTimeout(() => { window.location.href = 'index.html'; }, 700);
}

function vtDemoLogin() {
  localStorage.setItem('vt_trader', JSON.stringify({ name: 'David Odemilin', email: 'david@vincetrade.io' }));
  toast('Trader session active');
  setTimeout(() => { window.location.href = 'index.html'; }, 600);
}

const vtTrader = JSON.parse(localStorage.getItem('vt_trader') || 'null');
const vtNav = document.getElementById('vtAuthNav');
if (vtTrader && vtNav) vtNav.textContent = vtTrader.name.split(' ')[0];

setInterval(() => {
  if (!liveFeed) return;
  assets.forEach((a) => {
    const delta = (Math.random() - 0.49) * 0.0025;
    a.price = Math.max(1, a.price * (1 + delta));
    a.series[a.series.length - 1] = a.price;
  });
  renderAll();
}, 3200);

renderAll();
