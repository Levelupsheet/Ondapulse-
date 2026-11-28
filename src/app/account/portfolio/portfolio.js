const status = document.querySelector('#status');
const holdingsForm = document.querySelector('#holding');
const requestedAsset = new URLSearchParams(location.search).get('asset');
if (requestedAsset) holdingsForm.elements.asset.value = requestedAsset;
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
  for (const holding of portfolio.holdings) {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    const detail = document.createElement('p');
    const quote = quotes.get(holding.id);
    title.textContent = holding.id;
    detail.textContent = holding.quantity + ' units · Cost ' + money.format(holding.cost) +
      (quote > 0 ? ' · Snapshot value ' + money.format(quote * Number(holding.quantity)) : ' · Quote unavailable');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove holding';
    remove.addEventListener('click', () => save('/api/portfolio', 'PUT', {
      holdings: portfolio.holdings.filter(item => item.id !== holding.id)
    }));
    section.append(title, detail, remove);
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
