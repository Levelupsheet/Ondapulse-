const status = document.querySelector('#status');
const holdingsForm = document.querySelector('#holding');
const requestedAsset = new URLSearchParams(location.search).get('asset');
if (requestedAsset) { holdingsForm.elements.asset.value = requestedAsset; holdingsForm.closest("details").open = true; }
const positions = document.querySelector('#positions');
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
let portfolio;
let quotes = new Map();
let busy = false;

async function request(path, method = 'GET', body) {
  const response = await fetch(path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error((await response.json()).error);
  return response.json();
}

function render() {
  document.querySelector('#editor').hidden = false;
  document.querySelector('#csv').hidden = !portfolio.tier.csv;
  positions.replaceChildren();
  const priced = portfolio.holdings.filter(h => Number.isFinite(Number(quotes.get(h.id))) && Number(quotes.get(h.id)) > 0);
  const cost = portfolio.holdings.reduce((sum,h) => sum + Number(h.cost), 0);
  const value = priced.reduce((sum,h) => sum + Number(quotes.get(h.id)) * Number(h.quantity), 0);
  const pnl = value - priced.reduce((sum,h) => sum + Number(h.cost), 0);
  document.querySelector('#portfolio-summary').hidden = false;
  document.querySelector('#portfolio-value').textContent = priced.length || !portfolio.holdings.length ? money.format(value) : 'Unavailable';
  document.querySelector('#portfolio-cost').textContent = money.format(cost);
  const gain = document.querySelector('#portfolio-pnl');
  gain.textContent = priced.length ? money.format(pnl) : '—';
  gain.className = priced.length ? (pnl < 0 ? 'negative' : 'positive') : '';
  document.querySelector('#portfolio-coverage').textContent = !portfolio.holdings.length ? 'No holdings recorded' :
    priced.length + ' of ' + portfolio.holdings.length + ' holdings priced · ' + (priced.length === portfolio.holdings.length ? 'Stored market snapshot' : 'Partial valuation; missing quotes excluded');
  if (!portfolio.holdings.length) positions.textContent = 'Add a holding to start tracking your investments.';
  for (const holding of portfolio.holdings) {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    const detail = document.createElement('p');
    const quote = quotes.get(holding.id);
    title.textContent = holding.id;
    section.className = 'holding-row';
    detail.textContent = holding.quantity + ' units · Cost ' + money.format(holding.cost);
    const value = document.createElement('strong');
    value.textContent = quote > 0 ? money.format(quote * Number(holding.quantity)) : 'Quote unavailable';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove holding';
    remove.addEventListener('click', () => save('/api/portfolio', 'PUT', {
      holdings: portfolio.holdings.filter(item => item.id !== holding.id)
    }));
    const identity = document.createElement("div");
    identity.append(title, detail);
    section.append(identity, value, remove);
    positions.append(section);
  }
}

async function save(path, method, payload) {
  if (busy) return;
  busy = true;
  try {
    portfolio = await request(path, method, { revision: portfolio.revision, ...payload });
    render();
    status.textContent = portfolio.tier.name + ' · Portfolio saved.';
  } catch (error) {
    status.textContent = error.message;
  } finally { busy = false; }
}

holdingsForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(holdingsForm);
  const id = fields.get('asset').trim();
  const holding = { id, quantity: fields.get('quantity').trim(), cost: fields.get('cost').trim() };
  save('/api/portfolio', 'PUT', { holdings: [...portfolio.holdings.filter(item => item.id !== id), holding] });
});

document.querySelector('#import-form').addEventListener('submit', async event => {
  event.preventDefault();
  const file = new FormData(event.currentTarget).get('file');
  if (file.size > 150_000) {
    status.textContent = 'CSV must be 150 KB or smaller.';
    return;
  }
  try { await save('/api/portfolio/import', 'POST', { csv: await file.text() }); }
  catch { status.textContent = 'The CSV file could not be read.'; }
});

try {
  portfolio = await request('/api/portfolio');
  status.textContent = portfolio.tier.name + ' · ' + (portfolio.holdings.length ? 'Holdings loaded.' : 'No holdings yet.');
  render();
} catch (error) { status.textContent = error.message; }
if (portfolio) {
  try {
    const snapshot = await request('/api/market');
    if (snapshot.mode === 'snapshot') {
      quotes = new Map(snapshot.assets.map(asset => [asset.id, asset.price]));
      render();
    }
  } catch { /* Holdings remain available when quotes are unavailable. */ }
}
