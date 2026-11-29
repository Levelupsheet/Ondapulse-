const byId = id => document.getElementById(id);
const form = byId('balance');
const status = byId('status');
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const change = new Intl.NumberFormat('en-US', { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 2 });

function usd(cents) {
  if (cents === null || cents === undefined) return 'Unavailable';
  const value = BigInt(cents);
  const positive = value < 0n ? -value : value;
  return (value < 0n ? '−' : '') + money.formatToParts(positive / 100n).map(part =>
    part.type === 'fraction' ? String(positive % 100n).padStart(2, '0') : part.value).join('');
}
function text(parent, copy, tag = 'p') {
  const node = document.createElement(tag);
  node.textContent = copy;
  parent.append(node);
  return node;
}
async function request(path, options) {
  const response = await fetch(path, { ...options, signal: AbortSignal.timeout(12000) });
  if (response.status === 401) byId('sign-in').hidden = false;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}
function fieldState() {
  const existing = Boolean(form.elements.id.value);
  for (const key of ['name', 'category']) {
    form.elements[key].disabled = existing;
    form.elements[key].closest('label').hidden = existing;
  }
}
form.elements.id.addEventListener('change', fieldState);

function worthChart(points) {
  const chart = byId('worth-chart');
  chart.replaceChildren();
  if (points.length < 2) return;
  const values = points.map(point => BigInt(point.net_worth));
  const min = values.reduce((a,b) => a < b ? a : b);
  const extent = values.reduce((a,b) => a > b ? a : b) - min;
  const coords = values.map((value,index) => [8 + 584 * index / (values.length - 1),
    extent ? 104 - Number((value - min) * 96n / extent) : 56]);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 600 112');
  svg.setAttribute('aria-hidden','true');
  const line = document.createElementNS(ns,'polyline');
  line.setAttribute('points',coords.map(pair => pair.join(',')).join(' '));
  line.setAttribute('fill','none');
  line.setAttribute('stroke','var(--accent)');
  line.setAttribute('stroke-width','3');
  const marker = document.createElementNS(ns,'circle');
  marker.setAttribute('r','5');
  marker.setAttribute('fill','var(--accent)');
  svg.append(line,marker);
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = points.length - 1;
  slider.value = slider.max;
  slider.setAttribute('aria-label','Choose a recorded net worth date');
  const result = document.createElement('output');
  function update() {
    const index = Number(slider.value);
    const [x,y] = coords[index];
    marker.setAttribute('cx',x);
    marker.setAttribute('cy',y);
    result.textContent = points[index].date + ' · ' + usd(points[index].net_worth);
    slider.setAttribute('aria-valuetext',result.textContent);
  }
  slider.addEventListener('input',update);
  update();
  chart.append(svg,slider,result);
}

function balanceSummary(accounts) {
  const groups = [
    ['Cash', ['bank']], ['Investments', ['brokerage','retirement']],
    ['Crypto', ['crypto','wallet']], ['Debt', ['debt']]
  ];
  const container = byId('balance-summary');
  container.replaceChildren();
  for (const [label,categories] of groups) {
    const selected = accounts.filter(account => categories.includes(account.category));
    const card = document.createElement('section');
    text(card,label,'h2');
    text(card,selected.length ? usd(selected.reduce((total,account) => total + BigInt(account.cents),0n).toString()) : 'Untracked','strong');
    container.append(card);
  }
}

async function load() {
  const data = await request('./api/finance/pulse');
  worthChart(data.trend);
  balanceSummary(data.accounts);
  byId('net-worth').textContent = usd(data.totals.netWorth);
  const [previous, latest] = data.trend.slice(-2);
  byId('daily').textContent = latest
    ? 'Change between daily records ' + usd((BigInt(latest.net_worth) - BigInt(previous.net_worth)).toString())
    : 'Daily change unavailable until two complete dates are recorded.';
  byId('coverage').textContent = data.accounts.length ?
    'Assets ' + usd(data.totals.assets) + ' · Debt ' + usd(data.totals.debts) + ' · Manual balances' : 'Add an account to start tracking.';
  const accounts = byId('accounts');
  accounts.replaceChildren();
  form.elements.id.length = 1;
  for (const account of data.accounts) {
    form.elements.id.add(new Option(account.name, account.id));
    text(accounts, account.name + ' · ' + account.category + ' · ' + usd(account.cents) + ' · As of ' + account.date);
    const remove = text(accounts, 'Remove ' + account.name, 'button');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      if (!confirm('Remove this tracked account, its balances, and any linked cash-flow transactions?')) return;
      remove.disabled = true;
      try {
        await request('./api/finance/accounts?' + new URLSearchParams({ id: account.id }), { method: 'DELETE' });
        await load();
      } catch (error) { status.textContent = error.message; }
      finally { remove.disabled = false; }
    });
  }
  const watchlist = byId('watchlist');
  const filings = byId('filings');
  const trend = byId('trend');
  for (const container of [watchlist, filings, trend]) container.replaceChildren();
  byId('snapshot').textContent = data.markets.generatedAt ?
    'Snapshot collected ' + new Date(data.markets.generatedAt).toLocaleString() : 'Market snapshot unavailable.';
  for (const asset of data.markets.watchlist) {
    const row = text(watchlist, '');
    const link = text(row, asset.symbol, 'a');
    link.className = 'text-link';
    link.href = './dashboard.html?' + new URLSearchParams({ asset: asset.id }) + '#watch';
    const price = Number.isFinite(asset.price) && asset.price > 0 ? '$' + asset.price : 'Price unavailable';
    row.append(' · ' + price + ' · ' + (Number.isFinite(asset.change) ? change.format(asset.change / 100) : 'Move unavailable'));
  }
  if (!watchlist.childElementCount) text(watchlist, 'No synced watchlist assets with coverage in this snapshot.');
  for (const filing of data.markets.filings) {
    const row = text(filings, [filing.symbol, filing.form, filing.date].join(' · '));
    if (typeof filing.url === 'string' && filing.url.startsWith('https://www.sec.gov/')) {
      const link = text(row, ' Read filing', 'a');
      link.className = 'text-link';
      link.href = filing.url;
    }
  }
  if (!filings.childElementCount) text(filings, 'No covered filings for your synced watchlist.');
  for (const day of data.trend.slice().reverse()) text(trend, day.date + ' · ' + usd(day.net_worth));
  if (!trend.childElementCount) text(trend, 'No complete daily history yet.');
  byId('briefing').hidden = false;
  status.textContent = '';
  fieldState();
}
form.elements.date.value = new Date().toISOString().slice(0, 10);
form.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  if (!fields.id) delete fields.id;
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    await request('./api/finance/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields) });
    await load();
    status.textContent = 'Balance recorded.';
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});
load().catch(error => { status.textContent = error.message; });
