import { demo, paperTradesKey, paperTradeHistory } from './data.js';

const ledger = document.querySelector('#ledger');
const history = document.querySelector('#history');
const status = document.querySelector('#quote-status');
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const unitPrice = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: 8 });
const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const money = cents => dollars.format(cents / 100);
let snapshot;

function loadTrades(mode) {
  const saved = JSON.parse(localStorage.getItem(paperTradesKey(mode)) ?? '[]');
  return Array.isArray(saved) ? saved : [];
}

function render() {
  const sample = ledger.value === 'sample';
  status.textContent = sample ? 'Comparisons use sample prices.'
    : snapshot ? 'Market snapshot from ' + new Date(snapshot.generatedAt).toLocaleString()
    : 'Market prices are unavailable. Saved fills and realized results are still shown.';
  let trades;
  try {
    trades = loadTrades(ledger.value);
  } catch {
    history.textContent = 'Paper trade storage could not be read.';
    return;
  }
  const rows = paperTradeHistory(trades, sample ? demo.assets : snapshot?.assets ?? []);
  history.replaceChildren();
  if (!rows.length) history.textContent = 'No fills in this paper account yet.';
  for (const row of rows.reverse()) {
    const card = document.createElement('section');
    const heading = document.createElement('h2');
    const sold = row.side === 'sell';
    heading.textContent = (sold ? 'Sold ' : 'Bought ') + quantity.format(row.units / 10_000) + ' ' + row.symbol;
    const details = document.createElement('dl');
    const fields = [
      ['Fill date', new Date(row.date).toLocaleString()],
      ['Fill price per share or coin', unitPrice.format(row.price)],
      ['Amount invested', money(row.invested)]
    ];
    if (sold) {
      fields.push(['Sale proceeds', money(row.cents)], ['Realized gain or loss', money(row.realized)]);
      if (row.heldValue === null) fields.push(['Value if held', 'Price unavailable']);
      else {
        fields.push(['Latest unit price', unitPrice.format(row.latestPrice)], ['Value if held', money(row.heldValue)],
          ['Difference from sale proceeds', money(row.difference)]);
        if (row.quotedAt) fields.push(['Quote time', new Date(row.quotedAt).toLocaleString()]);
      }
    }
    for (const [label, value] of fields) {
      const cell = document.createElement('div');
      const term = document.createElement('dt');
      const definition = document.createElement('dd');
      term.textContent = label;
      definition.textContent = value;
      cell.append(term, definition);
      details.append(cell);
    }
    card.append(heading, details);
    history.append(card);
  }
}

try {
  if (!loadTrades('snapshot').length && loadTrades('sample').length) ledger.value = 'sample';
} catch {
  // render() reports unreadable storage.
}
ledger.addEventListener('change', render);
render();
try {
  const response = await fetch('/api/market', { signal: AbortSignal.timeout(10_000) });
  if (response.ok) {
    const data = await response.json();
    if (data.mode === 'snapshot' && Array.isArray(data.assets) && Number.isFinite(Date.parse(data.generatedAt))) snapshot = data;
  }
} catch {
  // Keep saved trades visible if a snapshot is unavailable.
}
render();
