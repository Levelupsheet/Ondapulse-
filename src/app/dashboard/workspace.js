import { scoreAsset } from './score.js';
import { researchEvidence } from './research.js';
import { demo, selectAssets, signals, paperAccount, makePaperTrade, paperTradesKey, paperPerformance } from './data.js';

const byId = id => document.getElementById(id);
const search = byId('search');
const sort = byId('sort');
const chain = byId('chain');
const marketFilterForm = byId('market-filter-form');
let marketFilters = {};
const pageSize = () => matchMedia("(max-width: 860px)").matches ? 20 : 100;
let visibleCount = pageSize();
const recent = byId('recent');
const results = byId('results');
const dialog = byId('dialog');
const assetDialog = byId('asset-dialog');
let assetTrigger;
let activeAssetId;
let terminalAssetId;
let terminalDataset;
function assetLocation() {
  return new URL(location.href);
}
function syncAssetLocation() {
  const id = assetLocation().searchParams.get('asset');
  if (!id) {
    if (assetDialog.open) assetDialog.close();
    return;
  }
  const asset = locate(id);
  if (asset && (!assetDialog.open || activeAssetId !== id)) showAsset(asset, null, false);
}
let watchChangedInDialog = false;
assetDialog.addEventListener('close', () => {
  if (assetDialog.open) return;
  const url = assetLocation();
  if (url.searchParams.get('asset') === activeAssetId) {
    url.searchParams.delete('asset');
    history.replaceState(null, '', url);
  }
  activeAssetId = null;
  if (watchChangedInDialog) render();
  watchChangedInDialog = false;
  const trigger = assetTrigger?.isConnected ? assetTrigger
    : [...results.querySelectorAll('.asset')].find(button => button.dataset.id === assetTrigger?.dataset.id);
  if (!trigger) search.closest("details").open = true;
  (trigger ?? search).focus();
});
const dialogContent = byId('dialog-content');
const views = {
  all: ['Markets', 'Compare the latest available stock and crypto snapshots.', 'Discover assets'],
  stock: ['Stocks', 'Explore US equities, compare moves, and review recent filings.', 'US equities'],
  crypto: ['Crypto', 'Check trading activity, pool liquidity, and recent pairs.', 'Tokens and pairs'],
  radar: ['OndaRadar', 'Track SEC registration evidence and provider-observed listings.', 'Listing and registration evidence'],
  listings: ['Listing discovery', 'Stocks first seen in the provider universe this week. Use SEC filings and exchange records to verify listing dates.', 'Recently detected stocks'],
  filings: ['SEC filings', 'Browse filing metadata for registration, financial reports, and company updates.', 'Recent filings'],
  watch: ['Watchlist', 'Keep your research targets and notes in one place.', 'Saved assets'],
  alerts: ['Price alerts', 'Review targets against the latest cached market snapshot.', 'Saved price alerts'],
  paper: ['Paper lab', 'Practice position sizing and track simulated fills.', 'Paper account']
};
const keys = { watch: 'ondapulse.watchlist.v1', notes: 'ondapulse.notes.v1', alerts: 'ondapulse.alerts.v1' };
const watched = new Set(read(keys.watch, []));
const notes = new Map(read(keys.notes, []));
const previewSamples = new URLSearchParams(location.search).get('sample') === '1';
let dataset = previewSamples ? demo : { mode: 'unavailable', assets: [], filings: [] };
let view;
let accountAddress;
let walletProvider;
let tradeError = '';
let tradeDraft = {};

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 8 });
const cash = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('en-US', { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 2 });
const quantityFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const activeMotion = new Map();
const settle = 'cubic-bezier(.22, 1, .36, 1)';
const rise = [{ opacity: .55, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }];

function animate(node, frames, duration, delay = 0) {
  if (!node?.animate || motionPreference.matches) return;
  activeMotion.get(node)?.cancel();
  const animation = node.animate(frames, { duration, delay, easing: settle, fill: 'backwards' });
  activeMotion.set(node, animation);
  const clear = () => {
    if (activeMotion.get(node) === animation) activeMotion.delete(node);
  };
  animation.onfinish = clear;
  animation.oncancel = clear;
}

motionPreference.addEventListener('change', event => {
  if (event.matches) {
    for (const animation of activeMotion.values()) animation.cancel();
    activeMotion.clear();
  }
});

function animateView() {
  animate(byId('page-title'), rise, 320);
  animate(byId('page-description'), rise, 340, 25);
  for (const [index, card] of [...byId('metrics').children].entries()) {
    animate(card, rise, 340, 35 + index * 45);
  }
  animate(results, rise, 340, 75);
}

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    byId('notice').textContent = 'This browser could not save your changes.';
    return false;
  }
}

function el(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function action(label, callback, className) {
  const button = el('button', label, className);
  button.type = 'button';
  button.addEventListener('click', callback);
  return button;
}

function external(label, url, host) {
  try {
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.hostname !== host) return null;
    const link = el('a', label, 'text-link');
    link.href = target.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  } catch {
    return null;
  }
}

function table(headers, className) {
  const wrapper = el('div', undefined, 'table-wrap');
  const node = el('table', undefined, className);
  const top = node.createTHead().insertRow();
  for (const heading of headers) {
    const th = el('th', heading);
    th.scope = 'col';
    top.append(th);
  }
  const body = node.createTBody();
  wrapper.append(node);
  return { wrapper, body };
}

const price = value => Number.isFinite(value) ? usd.format(value) : '—';
const change = value => Number.isFinite(value) ? percent.format(value / 100) : '—';
const money = cents => cents === null ? 'Unavailable' : cash.format(cents / 100);
const venue = asset => asset.market === 'stock' ? (asset.exchange ?? 'US equity') : (asset.chain ?? 'Crypto');
const tradesKey = () => paperTradesKey(dataset.mode === 'sample' ? 'sample' : 'snapshot');
const locate = id => dataset.assets.find(asset => asset.id === id);

function volume(asset) {
  if (!Number.isFinite(asset.volume)) return '—';
  const shares = asset.market === 'stock' && dataset.mode === 'snapshot';
  return shares ? compact.format(asset.volume) + ' shares' : '$' + compact.format(asset.volume);
}

function setMetrics(items) {
  byId('metrics').replaceChildren(...items.map(([label, value]) => {
    const card = el('div', undefined, 'metric');
    card.append(el('span', label), el('strong', value));
    return card;
  }));
}

function renderMarkets() {
  const selected = selectAssets(dataset.assets, { view: view === 'listings' ? 'stock' : view, query: search.value, sort: sort.value, watched, filters: marketFilters, chain: view === 'crypto' ? chain.value : '', stockVolumeInShares: dataset.mode === 'snapshot', recentOnly: recent.checked || view === 'listings' });
  const stockCount = dataset.assets.filter(asset => asset.market === 'stock').length;
  const movers = selected.filter(asset => Number.isFinite(asset.change));
  const leader = movers.reduce((best, asset) => !best || asset.change > best.change ? asset : best, null);
  if (view === 'crypto') {
    const recentPairs = selected.filter(asset => signals(asset).includes('Pair under 48 hours old')).length;
    setMetrics([['Tokens', selected.length], ['Recent pairs', recentPairs], ['Strongest move', leader ? change(leader.change) : '—']]);
  } else if (view === 'all') {
    setMetrics([['Stocks tracked', stockCount], ['Crypto tracked', dataset.assets.length - stockCount], ['Watchlist', watched.size]]);
  } else {
    setMetrics([['Assets shown', selected.length], ['Advancing', movers.filter(asset => asset.change > 0).length], ['Strongest move', leader ? change(leader.change) : '—']]);
  }
  byId('result-count').textContent = selected.length + (selected.length === 1 ? ' asset' : ' assets');
  if (!selected.length) {
    const message = dataset.mode === 'unavailable' ? 'Market search is coming soon — live stock and crypto data is not available yet.' : view === 'watch' && !watched.size ? 'Select a star to add an asset to your watchlist.' : 'No assets match this view or search.';
    results.replaceChildren(el('p', message, 'empty'));
    return;
  }
  const { wrapper, body } = table(['Asset', 'Venue', 'Price', 'Change', 'Volume', 'Watch'], 'asset-table');
  const visible = selected.slice(0, visibleCount);
  for (const asset of visible) {
    const row = body.insertRow();
    const name = action(asset.symbol, () => showAsset(asset, name), 'asset');
    name.dataset.id = asset.id;
    name.setAttribute('aria-haspopup', 'dialog');
    row.addEventListener('click', event => {
      if (!event.target.closest('button, a')) showAsset(asset, name);
    });
    name.append(el('small', asset.name));
    row.insertCell().append(name);
    const values = [venue(asset), price(asset.price), change(asset.change), volume(asset)];
    for (const [index, name] of ['market', 'price', 'change', 'volume'].entries()) {
      const cell = row.insertCell();
      cell.className = name + '-col';
      if (name === 'change' && Number.isFinite(asset.change)) cell.classList.add(asset.change < 0 ? 'negative' : 'positive');
      cell.textContent = name === 'volume' ? 'Vol. ' + values[index] : values[index];
    }
    const tracked = watched.has(asset.id);
    const watch = action(tracked ? '★' : '☆', () => {
      if (!watched.delete(asset.id)) watched.add(asset.id);
      if (save(keys.watch, [...watched])) byId('notice').textContent = watched.has(asset.id) ? 'Tracking ' + asset.symbol + '.' : 'Removed ' + asset.symbol + '.';
      render();
      const replacement = [...results.querySelectorAll('.watch')].find(button => button.dataset.id === asset.id);
      (replacement ?? search).focus();
      if (replacement) {
        animate(replacement, [
          { transform: 'scale(.90)' },
          { transform: 'scale(1.12)', offset: .48 },
          { transform: 'scale(1)' }
        ], 270);
      }
    }, 'watch');
    watch.dataset.id = asset.id;
    watch.setAttribute('aria-label', 'Watch ' + asset.symbol);
    watch.setAttribute('aria-pressed', String(tracked));
    const cell = row.insertCell();
    cell.className = 'watch-col';
    cell.append(watch);
  }
  results.replaceChildren(wrapper);
  if (selected.length > visible.length) results.append(action('Show ' + pageSize() + ' more assets', () => {
    visibleCount += pageSize();
    render();
    results.querySelectorAll('.asset')[visible.length]?.focus();
  }));
}

function filingRow(filing) {
  const row = el('article', undefined, 'filing');
  const text = el('div');
  text.append(el('h3', filing.symbol + ' · ' + filing.form), el('p', [filing.title, filing.category, filing.date].filter(Boolean).join(' · ')));
  row.append(text);
  const link = external('View SEC filing', filing.url, 'www.sec.gov');
  if (link) row.append(link);
  return row;
}

async function renderRadar() {
  const target = el('div', undefined, 'filings');
  results.replaceChildren(target);
  setMetrics([['Source', 'SEC EDGAR'], ['Verified IPO calendar', 'Unavailable'], ['Pre-DEX coverage', 'Unavailable']]);
  byId('result-count').textContent = 'Registration filings do not establish a trading date.';
  target.append(el('p', 'Loading cached radar evidence…', 'empty'));
  try {
    const data = await api('./api/radar');
    target.replaceChildren();
    const term = search.value.trim().toLowerCase();
    for (const item of data.filings.filter(filing => [filing.symbol, filing.name, filing.form].some(field =>
      field?.toLowerCase().includes(term))).slice(0, 100)) {
      const row = el('section', undefined, 'filing');
      const content = el('div');
      content.append(el('h3', item.symbol + ' · ' + item.form), el('p', item.date + ' · ' + item.status));
      row.append(content);
      const link = external('Read SEC filing', item.url, 'www.sec.gov');
      if (link) row.append(link);
      target.append(row);
    }
    if (!target.childElementCount) target.append(el('p', 'No matching registration evidence in the cached scan.', 'empty'));
  } catch (error) { target.replaceChildren(el('p', error.message, 'empty')); }
}

function renderFilings() {
  const query = search.value.trim().toLowerCase();
  const displayed = dataset.filings.filter(filing => [filing.symbol, filing.form, filing.title, filing.category].join(' ').toLowerCase().includes(query));
  setMetrics([['Filings shown', displayed.length], ['Registrations', displayed.filter(item => item.category === 'Registration').length], ['Company updates', displayed.filter(item => item.category === 'Company update').length]]);
  byId('result-count').textContent = displayed.length + ' filings';
  results.replaceChildren(...displayed.slice(0, 100).map(filingRow));
  if (!displayed.length) results.append(el('p', 'No filings match this search.', 'empty'));
  if (displayed.length > 100) results.append(el('p', 'Showing the latest 100 matching filings.', 'empty'));
}

function choice(label, options, preferred) {
  const wrapper = el('label', label);
  const select = el('select');
  for (const [value, name] of options) {
    const option = el('option', name);
    option.value = value;
    select.append(option);
  }
  if (preferred && options.some(([value]) => value === preferred)) select.value = preferred;
  wrapper.append(select);
  return { wrapper, select };
}

function renderPaper() {
  const trades = read(tradesKey(), []);
  const account = paperAccount(trades, dataset.assets);
  setMetrics([['Paper cash', money(account.cash)], ['Account value', money(account.equity)], ['Open positions', account.holdings.length]]);
  byId('result-count').textContent = 'Fills use the displayed snapshot price. Orders are simulated.';
  const section = el('div', undefined, 'paper');
  const form = el('form', undefined, 'form');
  const eligible = dataset.assets.filter(asset => asset.price > 0);
  const asset = choice('Asset', eligible.map(item => [item.id, item.symbol + ' · ' + venue(item)]), tradeDraft.id);
  const side = choice('Side', [['buy', 'Buy'], ['sell', 'Sell']], tradeDraft.side);
  const quantity = el('input');
  quantity.type = 'number';
  quantity.min = '0.0001';
  quantity.step = '0.0001';
  quantity.value = tradeDraft.quantity ?? '1';
  quantity.required = true;
  const label = el('label', 'Quantity');
  label.append(quantity);
  const submit = el('button', 'Simulate trade', 'primary');
  submit.disabled = eligible.length === 0;
  form.append(asset.wrapper, side.wrapper, label, submit);
  form.addEventListener('submit', event => {
    event.preventDefault();
    tradeDraft = { id: asset.select.value, side: side.select.value, quantity: quantity.value };
    try {
      const current = read(tradesKey(), []);
      const trade = makePaperTrade({ account: paperAccount(current, dataset.assets), asset: locate(tradeDraft.id), side: tradeDraft.side, quantity: tradeDraft.quantity });
      if (!save(tradesKey(), [...current, trade])) throw new Error('Paper trade storage is unavailable.');
      tradeError = '';
      byId('notice').textContent = 'Simulated ' + trade.side + ' recorded for ' + trade.symbol + '.';
    } catch (error) {
      tradeError = error.message;
    }
    render();
    results.querySelector('form button')?.focus();
  });
  const status = el('p', tradeError, 'negative');
  if (tradeError) status.setAttribute('role', 'alert');
  section.append(form, status, el('h3', 'Open positions'));
  if (account.holdings.length) {
    const { wrapper, body } = table(['Asset', 'Quantity', 'Cost basis', 'Market value']);
    for (const position of account.holdings) {
      const row = body.insertRow();
      for (const value of [position.symbol, quantityFormat.format(position.units / 10_000), money(position.cost), money(position.value)]) row.insertCell().textContent = value;
    }
    section.append(wrapper);
  } else section.append(el('p', 'You have no open positions.'));
  const performance = paperPerformance(trades, dataset.assets);
  const stats = el('dl');
  const ratio = value => value === null ? 'Unavailable' : percent.format(value);
  for (const [label, value] of [
    ['Closed sale fills', String(performance.sales)], ['Realized P/L', money(performance.realized)],
    ['Unrealized P/L', money(performance.unrealized)], ['Total return', ratio(performance.totalReturn)],
    ['Winning sale fills', ratio(performance.winRate)], ['Average gain', money(performance.averageGain)],
    ['Average loss', money(performance.averageLoss)],
    ['Profit factor', performance.profitFactor === null ? 'Unavailable' : performance.profitFactor.toFixed(2)]
  ]) {
    const item = el('div');
    item.append(el('dt', label), el('dd', value));
    stats.append(item);
  }
  const performancePanel = el('details');
  performancePanel.append(el('summary', 'Paper performance'),
    el('p', 'Calculated from simulated fills and the current dataset. Win rate counts sell fills, including partial sales.'), stats);
  section.append(performancePanel);
  section.append(el('h3', 'Recent simulated fills'));
  if (trades.length) {
    const history = el('ol', undefined, 'paper-history');
    for (const trade of trades.slice(-10).reverse()) {
      const timestamp = new Date(trade.date).toLocaleString();
      history.append(el('li', [trade.side.toUpperCase(), quantityFormat.format(trade.units / 10_000), trade.symbol, 'at ' + price(trade.price), '· ' + timestamp].join(' ')));
    }
    section.append(history);
  } else section.append(el('p', 'Your simulated orders will appear here.'));
  results.replaceChildren(section);
}

function renderAlerts() {
  const alerts = read(keys.alerts, []);
  let metCount = 0;
  const list = el('div');
  for (const alert of alerts) {
    const card = el('section', undefined, 'dialog-section');
    const asset = dataset.mode === 'snapshot' ? locate(alert.id) : null;
    const quoted = asset?.price > 0;
    const met = quoted && (alert.direction === 'above' ? asset.price >= alert.target : asset.price <= alert.target);
    if (met) metCount++;
    const condition = alert.direction === 'above' ? 'at or above ' : 'at or below ';
    card.append(el('h3', alert.symbol + ' ' + condition + price(alert.target)),
      el('p', quoted ? (met ? 'Target met · ' : 'Waiting · ') + price(asset.price) : 'Quote unavailable'),
      action('Remove alert', () => {
        if (save(keys.alerts, read(keys.alerts, []).filter(item => item.id !== alert.id))) render();
        else byId('notice').textContent = 'Could not remove the alert.';
      }));
    list.append(card);
  }
  setMetrics([['Saved targets', alerts.length], ['Targets met', metCount]]);
  byId('result-count').textContent = 'Targets update when you load a market snapshot.';
  const synced = el('section', undefined, 'paper');
  synced.append(el('h3', 'Synced targets'));
  results.replaceChildren(alerts.length ? list : el('p', 'Open an asset from a market snapshot to save a price alert.'), synced);
  api('./api/alerts').then(({ items }) => {
    if (!items.length) synced.append(el('p', 'No synced targets yet.'));
    for (const item of items) {
      const button = action('Remove ' + item.id, async () => {
        try {
          await api('./api/alerts?' + new URLSearchParams({ id: item.id }), { method: 'DELETE' });
          if (view === 'alerts') render();
        } catch (error) { byId('notice').textContent = error.message; }
      });
      synced.append(el('p', item.id + ' · ' + item.direction + ' ' + price(Number(item.target))), button);
    }
  }).catch(error => synced.append(el('p', error.message)));
}

function alertForm(asset) {
  const form = el('form', undefined, 'dialog-section swap-form');
  const direction = choice('Trigger when price is', [['above', 'At or above'], ['below', 'At or below']]);
  const label = el('label', 'Target price in USD');
  const input = el('input');
  input.type = 'number';
  input.required = true;
  input.step = 'any';
  input.min = '0';
  label.append(input);
  const status = el('p');
  status.setAttribute('role', 'status');
  const existing = read(keys.alerts, []).find(alert => alert.id === asset.id);
  if (existing) {
    input.value = existing.target;
    direction.select.value = existing.direction;
  }
  const sync = action('Save to account', async () => {
    if (!form.reportValidity()) return;
    sync.disabled = true;
    try {
      await api('./api/alerts', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: asset.id, direction: direction.select.value, target: Number(input.value) }) });
      status.textContent = 'Synced alert saved. Shared scans will evaluate the target.';
    } catch (error) { status.textContent = error.message; }
    finally { sync.disabled = false; }
  });
  form.append(direction.wrapper, label, el('button', 'Save in this browser'), sync, status);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const target = Number(input.value);
    if (!Number.isFinite(target) || target <= 0) {
      status.textContent = 'Enter a positive target price.';
      return;
    }
    const alerts = read(keys.alerts, []).filter(alert => alert.id !== asset.id);
    if (alerts.length >= 100) {
      status.textContent = 'Remove a saved alert before adding another.';
      return;
    }
    alerts.push({ id: asset.id, symbol: asset.symbol, direction: direction.select.value, target });
    status.textContent = save(keys.alerts, alerts) ? 'Alert saved in this browser.' : 'Could not save the alert.';
  });
  return form;
}

function openDialog(title, ...content) {
  const heading = el('h2', title);
  heading.id = 'dialog-title';
  dialogContent.replaceChildren(heading, ...content);
  if (!dialog.open) dialog.showModal();
}

function showAsset(asset, trigger, updateLocation = true) {
  if (updateLocation) {
    const url = assetLocation();
    url.searchParams.set('asset', asset.id);
    history.pushState(null, '', url);
  }
  activeAssetId = asset.id;
  assetTrigger = trigger;
  byId('asset-dialog-title').textContent = asset.symbol + ' · ' + asset.name;
  byId('asset-dialog-market').textContent = (asset.market === 'stock' ? 'Stock' : 'Crypto') +
    (dataset.mode === 'snapshot' ? ' · Market snapshot' : ' · Sample data');
  const summary = el('dl');
  const facts = [['Venue', venue(asset)], ['Price', price(asset.price)], ['Change', change(asset.change)], ['Volume', volume(asset)]];
  if (asset.market === 'crypto') facts.push(['Pool liquidity', price(asset.liquidity)]);
  if (!asset.quotedAt && dataset.mode === 'snapshot') facts.push(['Snapshot collected', new Date(dataset.generatedAt).toLocaleString()]);
  if (asset.source) facts.push(['Source', asset.source]);
  if (asset.delayed) facts.push(['Feed timing', 'Delayed']);
  if (asset.quotedAt && Date.now() - Date.parse(asset.quotedAt) > 8 * 3_600_000) facts.push(['Freshness', 'Quote older than 8 hours']);
  if (asset.securityType) facts.push(['Security type', asset.securityType]);
  if (Number.isFinite(asset.marketCap)) facts.push(['Market cap', price(asset.marketCap)]);
  if (Number.isFinite(asset.spread)) facts.push(['Quoted spread', price(asset.spread)]);
  if (asset.quotedAt) facts.push(['Quote time', new Date(asset.quotedAt).toLocaleString()]);
  if (asset.feed) facts.push(['Quote feed', asset.feed.toUpperCase()]);
  if (asset.venueId) facts.push(['DEX venue', asset.venueId]);
  if (asset.createdAt) facts.push(['Pool created', new Date(asset.createdAt).toLocaleString()]);
  if (asset.firstSeen) facts.push(['First seen in provider feed', new Date(asset.firstSeen).toLocaleString()]);
  if (asset.address) facts.push(['Token address', asset.address]);
  for (const [label, value] of facts) {
    const pair = el('div');
    pair.append(el('dt', label), el('dd', value));
    summary.append(pair);
  }
  const flags = el('section', undefined, 'dialog-section');
  flags.append(el('h3', 'Research flags'));
  const evidence = researchEvidence(asset, dataset.filings);
  const riskFlags = evidence.flags;
  if (evidence.shareHistory) {
    const { current, currentDate, previous, previousDate } = evidence.shareHistory;
    flags.append(el('p', quantityFormat.format(previous) + ' shares on ' + previousDate + ' and ' + quantityFormat.format(current) + ' shares on ' + currentDate + ', as reported in SEC filings. Review issuance and split history to explain the change.'));
  }
  if (dataset.filings.some(filing => filing.assetId === asset.id && filing.category === 'Offering')) riskFlags.push('Prospectus supplement on file. Review the terms and share count.');
  if (riskFlags.length) {
    const list = el('ul');
    list.append(...riskFlags.map(flag => el('li', flag)));
    flags.append(list);
  } else flags.append(el('p', 'No configured flags match this snapshot.'));
  if (asset.market === 'crypto') flags.append(el('p', 'Verified circulating supply and holder concentration are unavailable.'));
  const score = el('details', undefined, 'dialog-section');
  const measures = asset.score ?? scoreAsset(asset, evidence);
  const showMeasure = value => value === null ? 'Insufficient data' : value + '/100';
  score.append(el('summary', 'OndaScore · ' + showMeasure(measures.opportunity)),
    el('p', 'Market evidence model ' + measures.version + '. Risk and confidence are independent.'));
  for (const [label, key] of [['Momentum', 'momentum'], ['Liquidity', 'liquidity'], ['Catalyst evidence', 'catalyst'],
    ['Long-term potential', 'longTerm'], ['Fundamentals', 'fundamentals'], ['Observed risk flags', 'risk'], ['Data confidence', 'confidence']]) {
    score.append(el('p', label + ' · ' + showMeasure(measures[key])));
  }
  const checks = el('section', undefined, 'dialog-section');
  checks.append(el('h3', 'Research checklist'));
  const checklist = el('ul');
  checklist.append(...evidence.checks.map(item => el('li', item)));
  checks.append(checklist);
  const brief = el('section', undefined, 'dialog-section');
  if (dataset.mode === 'snapshot') loadBrief(asset.id, brief);
  else brief.append(el('p', 'Cached AI research is unavailable in sample mode.'));
  const chart = el('section', undefined, 'price-chart');
  chart.append(el('h3', 'Historical prices'));
  if (dataset.mode === 'snapshot') loadPriceChart(asset.id, chart);
  else chart.append(el('p', 'Historical market prices are unavailable in sample mode.'));
  const records = dataset.filings.filter(filing => filing.assetId === asset.id).slice(0, 3);
  const filings = el('section', undefined, 'dialog-section');
  if (records.length) filings.append(el('h3', 'Latest filings'), ...records.map(filingRow));
  const source = external('View pair on DEX Screener', asset.url, 'dexscreener.com');
  const noteLabel = el('label', 'Research note', 'dialog-section');
  const note = el('textarea');
  note.maxLength = 3000;
  note.rows = 3;
  note.value = notes.get(asset.id) ?? '';
  noteLabel.append(note);
  const noteState = el('p');
  noteState.setAttribute('role', 'status');
  const saveNote = action('Save note', () => {
    const next = new Map(read(keys.notes, []));
    if (note.value.trim()) next.set(asset.id, note.value.trim());
    else next.delete(asset.id);
    if (save(keys.notes, [...next])) {
      notes.clear();
      for (const [id, text] of next) notes.set(id, text);
      noteState.textContent = 'Note saved.';
    } else noteState.textContent = 'Could not save this note.';
  });
  const openPaper = side => {
    tradeDraft = { id: asset.id, side };
    const url = assetLocation();
    url.searchParams.delete('asset');
    history.replaceState(null, '', url);
    assetDialog.close();
    if (location.hash === '#paper') render();
    else location.hash = 'paper';
  };
  const watchStatus = el('p');
  watchStatus.setAttribute('role', 'status');
  const watch = action('', () => {
    const next = new Set(read(keys.watch, []));
    if (!next.delete(asset.id)) next.add(asset.id);
    if (!save(keys.watch, [...next])) {
      watchStatus.textContent = 'Could not update your watchlist.';
      return;
    }
    watched.clear();
    for (const id of next) watched.add(id);
    watchChangedInDialog = true;
    updateWatch();
    watchStatus.textContent = next.has(asset.id) ? 'Added to watchlist.' : 'Removed from watchlist.';
  });
  function updateWatch() {
    watch.textContent = watched.has(asset.id) ? 'Remove from watchlist' : 'Add to watchlist';
  }
  updateWatch();
  const actions = el('div', undefined, 'asset-dialog-actions');
  const portfolio = el('a', 'Manage holdings', 'text-link');
  portfolio.href = './portfolio.html?' + new URLSearchParams({ asset: asset.id });
  actions.append(watch, action('Paper buy', () => openPaper('buy')), action('Paper sell', () => openPaper('sell')), portfolio);
  if (asset.market === 'crypto') actions.append(action('Swap estimate', () => {
    assetDialog.close();
    renderSwap();
  }));
  if (source) actions.append(source);

  const navigation = el('nav', undefined, 'asset-dialog-nav');
  navigation.setAttribute('aria-label', 'Asset details');
  const sections = [
    ['Overview', [chart, summary, score]],
    ['Research', [checks, brief]],
    ['Risk', [flags]],
    ['Notes', [noteLabel, saveNote, noteState]]
  ];
  if (asset.market === 'crypto') sections.push(['Catalysts', [el('p', 'Verified crypto news and catalyst coverage is unavailable.')]]);
  if (dataset.mode === 'snapshot') sections.push(['Price alert', [alertForm(asset)]]);
  if (asset.market === 'stock') {
    if (!records.length) filings.append(el('p', 'No recent filings in this dataset.'));
    sections.splice(2, 0, ['Filings & catalysts', [filings, el('p', 'External news coverage is unavailable.')]]);
  }
  const panels = el('div');
  for (const [index, [label, contents]] of sections.entries()) {
    const panel = el('section', undefined, 'asset-dialog-panel');
    panel.id = 'asset-panel-' + index;
    panel.setAttribute('aria-label', label);
    panel.hidden = index !== 0;
    panel.append(...contents);
    const button = action(label, () => {
      for (const child of panels.children) child.hidden = child !== panel;
      for (const sibling of navigation.children) sibling.setAttribute('aria-pressed', String(sibling === button));
    });
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-pressed', String(index === 0));
    panels.append(panel);
    navigation.append(button);
  }
  byId('asset-dialog-content').replaceChildren(actions, watchStatus, navigation, panels);
  if (!assetDialog.open) assetDialog.showModal();
}

async function api(path, options) {
  const response = await fetch(path, { ...options, signal: AbortSignal.timeout(14_000) });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('This feature requires the OndaSheeT backend.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'This service is temporarily unavailable.');
  return data;
}

async function loadPriceChart(id, section) {
  const state = el('p', 'Loading recorded prices…');
  state.setAttribute('role', 'status');
  section.append(state);
  try {
    const { points } = await api('./api/market/history?' + new URLSearchParams({ id }));
    if (points.length < 2) {
      state.textContent = 'Waiting for at least two recorded market observations.';
      return;
    }
    const values = points.map(point => point.price);
    const low = Math.min(...values);
    const span = Math.max(...values) - low;
    const first = Date.parse(points[0].time);
    const duration = Date.parse(points.at(-1).time) - first;
    const coords = points.map(point => [10 + 580 * (Date.parse(point.time) - first) / duration,
      span ? 148 - 136 * (point.price - low) / span : 80]);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 600 160');
    svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS(svg.namespaceURI, 'polyline');
    line.setAttribute('points', coords.map(pair => pair.join(',')).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', 'var(--accent)');
    line.setAttribute('stroke-width', '2');
    const marker = document.createElementNS(svg.namespaceURI, 'circle');
    marker.setAttribute('r', '4');
    marker.setAttribute('fill', 'var(--violet)');
    svg.append(line, marker);
    const slider = el('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = String(points.length - 1);
    slider.value = slider.max;
    slider.setAttribute('aria-label', 'Select recorded price observation');
    const readout = el('output');
    function update() {
      const point = points[Number(slider.value)];
      const [x, y] = coords[Number(slider.value)];
      marker.setAttribute('cx', x);
      marker.setAttribute('cy', y);
      readout.textContent = new Date(point.time).toLocaleString() + ' · ' + price(point.price);
      slider.setAttribute('aria-valuetext', readout.textContent);
    }
    slider.addEventListener('input', update);
    update();
    state.textContent = 'Recorded market observations over the past 30 days';
    section.append(svg, slider, readout);
  } catch { state.textContent = 'Historical prices are temporarily unavailable.'; }
}

async function loadBrief(id, section) {
  try {
    const data = await api('./api/research?' + new URLSearchParams({ id }));
    section.append(el('h3', 'Cached AI brief'), el('p', data.summary),
      el('p', 'Generated ' + new Date(data.generatedAt).toLocaleString()));
  } catch {
    section.append(el('p', 'No cached AI brief is available for this asset.'));
  }
}

function renderSync() {
  const status = el('p');
  status.setAttribute('role', 'status');
  const controls = el('div', undefined, 'top-actions');
  let revision;
  let remote;
  const run = async callback => {
    for (const button of controls.children) button.disabled = true;
    try {
      await callback();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      load.disabled = false;
      use.disabled = !remote;
      sync.disabled = revision === undefined;
    }
  };
  const load = action('Check saved workspace', () => run(async () => {
    remote = await api('./api/workspace');
    revision = remote.revision;
    status.textContent = 'Account has ' + remote.watch.length + ' saved assets and ' + remote.notes.length + ' notes and ' + (remote.paperTrades?.length ?? 0) + ' paper fills.';
  }));
  const use = action('Use account copy in this browser', () => {
    if (!save(keys.watch, remote.watch) || !save(keys.notes, remote.notes)) {
      status.textContent = 'Browser storage could not save the account copy.';
      return;
    }
    watched.clear();
    for (const id of remote.watch) watched.add(id);
    notes.clear();
    for (const [id, note] of remote.notes) notes.set(id, note);
    render();
    const fillsSaved = !remote.paperTrades || save(paperTradesKey('snapshot'), remote.paperTrades);
    if (view === 'paper') render();
    status.textContent = fillsSaved ? 'Account copy loaded in this browser.'
      : 'Watchlist and notes were copied. Paper fills could not be saved.';
  });
  const sync = action('Replace account copy', () => run(async () => {
    remote = await api('./api/workspace', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision, watch: read(keys.watch, []), notes: read(keys.notes, []), paperTrades: read(paperTradesKey('snapshot'), []) })
    });
    revision = remote.revision;
    status.textContent = 'Browser watchlist, notes, and market-snapshot paper fills saved to your account.';
  }));
  use.disabled = true;
  sync.disabled = true;
  controls.append(load, use, sync);
  openDialog('Sync workspace', el('p', 'Choose which copy to keep. Loading the account copy replaces local watchlist entries, notes, and saved market-snapshot paper fills. Sample fills stay in this browser.'), controls, status);
}

function renderSwap() {
  const form = el('form', undefined, 'swap-form');
  const chain = choice('Network', [['1', 'Ethereum'], ['8453', 'Base'], ['42161', 'Arbitrum'], ['10', 'Optimism'], ['137', 'Polygon']]);
  form.append(chain.wrapper);
  for (const [name, title, pattern] of [
    ['sellToken', 'Sell token contract', '0x[0-9a-fA-F]{40}'],
    ['buyToken', 'Buy token contract', '0x[0-9a-fA-F]{40}'],
    ['sellAmount', 'Sell amount in base units', '[1-9][0-9]{0,77}']
  ]) {
    const label = el('label', title);
    const input = el('input');
    input.name = name;
    input.pattern = pattern;
    input.required = true;
    input.autocomplete = 'off';
    if (name === 'sellAmount') input.inputMode = 'numeric';
    label.append(input);
    form.append(label);
  }
  chain.select.name = 'chainId';
  const submit = el('button', 'Get estimate', 'primary');
  const status = el('p');
  status.setAttribute('role', 'status');
  form.append(submit, status);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    status.textContent = 'Fetching estimate…';
    try {
      const data = await api('./api/swap/price?' + new URLSearchParams(new FormData(form)));
      status.textContent = data.liquidityAvailable
        ? 'Estimated buy amount: ' + data.buyAmount + ' base units. Retrieved ' + new Date(data.retrievedAt).toLocaleTimeString() + '.'
        : 'No liquidity was returned for this pair.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });
  openDialog('Swap estimate', el('p', 'Compare an indicative price for two token contracts on the same network.'), form);
}

function renderWallet() {
  const body = el('div');
  const message = el('p');
  message.setAttribute('role', 'status');
  if (accountAddress) {
    body.append(el('p', accountAddress, 'wallet-address'), action('Disconnect from OndaSheeT', () => {
      accountAddress = undefined;
      walletProvider?.removeListener?.('accountsChanged', walletChanged);
      byId('wallet').textContent = 'Wallet';
      renderWallet();
    }));
  } else if (window.ethereum?.request) {
    const connect = action('Connect browser wallet', async () => {
      connect.disabled = true;
      try {
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        if (!/^0x[a-f0-9]{40}$/i.test(accounts?.[0] ?? '')) throw new Error('Unsupported address');
        accountAddress = accounts[0];
        walletProvider = window.ethereum;
        walletProvider.removeListener?.('accountsChanged', walletChanged);
        walletProvider.on?.('accountsChanged', walletChanged);
        updateWallet();
      } catch {
        message.textContent = 'Wallet connection was declined or unavailable.';
        connect.disabled = false;
      }
    });
    body.append(el('p', 'Share your public address using an Ethereum-compatible wallet.'), connect, message);
  } else {
    body.append(el('p', 'Open OndaSheeT in an Ethereum-compatible wallet browser or install a wallet extension to connect.'));
  }
  const center = el('a', 'Open email wallet and swaps');
  center.href = './wallet.html';
  body.append(center);
  openDialog('Wallet connection', body);
}

function walletChanged(accounts) {
  if (!accountAddress) return;
  accountAddress = /^0x[a-f0-9]{40}$/i.test(accounts?.[0] ?? '') ? accounts[0] : undefined;
  updateWallet();
}

function updateWallet() {
  byId('wallet').textContent = accountAddress ? accountAddress.slice(0, 6) + '…' + accountAddress.slice(-4) : 'Wallet';
  if (dialog.open && byId('dialog-title')?.textContent === 'Wallet connection') renderWallet();
}

function renderTerminal() {
  const root = byId('terminal');
  root.hidden = view !== 'all';
  if (root.hidden || terminalDataset === dataset) return;
  terminalDataset = dataset;
  const paper = paperAccount(read(tradesKey(), []), dataset.assets);
  const marketAssets = dataset.assets.filter(asset => asset.price > 0);
  const marketLeaders = [...marketAssets].sort((a, b) =>
    Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0) || a.symbol.localeCompare(b.symbol)).slice(0, 6);
  const featured = locate(terminalAssetId) ?? marketLeaders[0];
  const assets = el('section', undefined, 'terminal-pane terminal-assets');
  const balance = el('div', undefined, 'terminal-balance');
  balance.append(el('p', 'Paper portfolio'), el('strong', money(paper.equity)),
    el('p', money(paper.cash) + ' simulated cash'));
  const shortcuts = el('nav', undefined, 'terminal-shortcuts');
  shortcuts.setAttribute('aria-label', 'Portfolio shortcuts');
  for (const [label, href] of [['Holdings', './portfolio.html'], ['Paper Lab', '#paper'], ['Alerts', '#alerts']]) {
    const link = el('a', label);
    link.href = href;
    shortcuts.append(link);
  }
  assets.append(balance, shortcuts, el('h2', 'Active markets'));
  const marketList = el('div', undefined, 'terminal-market-list');
  const chartPane = el('section', undefined, 'terminal-pane terminal-chart');
  const actions = el('section', undefined, 'terminal-pane terminal-actions');

  function select(asset, trigger) {
    terminalAssetId = asset.id;
    for (const button of marketList.children) button.setAttribute('aria-pressed', String(button.dataset.id === asset.id));
    const heading = el('div', undefined, 'terminal-quote');
    heading.append(el('h2', asset.symbol + ' · ' + venue(asset)), el('strong', price(asset.price)),
      el('span', change(asset.change), asset.change < 0 ? 'negative' : 'positive'));
    const chart = el('div', undefined, 'price-chart terminal-plot');
    if (dataset.mode === 'snapshot') loadPriceChart(asset.id, chart);
    else chart.append(el('p', 'Historical prices appear when market observations are available.'));
    chartPane.replaceChildren(heading, chart);

    const status = el('p', dataset.mode === 'snapshot' ? 'Latest stored market snapshot' : 'Sample quotes');
    actions.replaceChildren(el('h2', asset.symbol + ' workspace'), status,
      action('Open research', event => showAsset(asset, event.currentTarget)),
      action('Paper buy', () => openTerminalPaper(asset, 'buy')),
      action('Paper sell', () => openTerminalPaper(asset, 'sell')));
    trigger?.focus();
  }
  function openTerminalPaper(asset, side) {
    tradeDraft = { id: asset.id, side };
    location.hash = 'paper';
  }
  for (const asset of marketLeaders) {
    const item = action('', event => select(asset, event.currentTarget));
    item.dataset.id = asset.id;
    const name = el('span');
    name.append(el('strong', asset.symbol), el('small', asset.name));
    const quote = el('span');
    quote.append(el('strong', price(asset.price)), el('small', change(asset.change), asset.change < 0 ? 'negative' : 'positive'));
    item.append(name, quote);
    marketList.append(item);
  }
  assets.append(marketList);
  if (featured) select(featured);
  else chartPane.append(el('p', 'No priced assets in this dataset.'));
  root.replaceChildren(assets, chartPane, actions);
}

function renderPriorities() {
  const region = byId('priorities');
  region.hidden = view !== 'all';
  if (region.hidden) return;
  const recentAsset = dataset.assets.find(asset => signals(asset).some(flag => /^(First seen|Pair under)/.test(flag)));
  const warning = dataset.assets.find(asset => asset.shareHistory?.current > asset.shareHistory?.previous ||
    (asset.market === 'crypto' && Number.isFinite(asset.liquidity) && asset.liquidity < 50_000));
  const filing = dataset.filings[0];
  const paper = paperAccount(read(tradesKey(), []), dataset.assets);
  const cards = [
    ['Recent discovery', recentAsset ? recentAsset.symbol + ' · ' + venue(recentAsset) : 'No recent listings or pairs in this snapshot.', '#listings', 'Browse listings'],
    ['Market catalysts', filing ? filing.symbol + ' · ' + filing.title : 'No recent filing metadata available.', '#filings', 'Review filings'],
    ['Risk watch', warning ? warning.symbol + ' · Research flag detected' : 'No prioritized share-count or liquidity flags.', '#watch', 'Open watchlist'],
    ['Paper portfolio', paper.holdings.length ? money(paper.equity) + ' · ' + paper.holdings.length + ' open positions' : 'No simulated positions.', '#paper', 'Open Paper Lab']
  ];
  region.replaceChildren(...cards.map(([title, text, href, label], index) => {
    const card = el('section');
    const asset = index === 0 ? recentAsset : index === 2 ? warning : null;
    const link = el('a', label, 'text-link');
    link.href = href;
    card.append(el('h2', title), el('p', text),
      asset ? action('Research ' + asset.symbol, event => showAsset(asset, event.currentTarget)) : link);
    return card;
  }));
}

function render() {
  const [title, description, resultsTitle] = views[view];
  renderTerminal();
  renderPriorities();
  byId('page-title').textContent = title;
  byId('page-description').textContent = description;
  byId('results-title').textContent = resultsTitle;
  search.closest('label').hidden = ['paper', 'alerts'].includes(view);
  byId('sort-label').hidden = ['paper', 'filings', 'alerts', 'radar'].includes(view);
  byId('chain-label').hidden = view !== 'crypto';
  byId('recent-label').hidden = !['all', 'stock', 'crypto'].includes(view);
  for (const anchor of document.querySelectorAll('.market-subnav a')) {
    if (anchor.hash === '#' + view) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  }
  byId('advanced-market-filters').hidden = ['paper', 'alerts', 'radar', 'filings'].includes(view);
  if (view === 'paper') renderPaper();
  else if (view === 'filings') renderFilings();
  else if (view === 'radar') renderRadar();
  else if (view === 'alerts') renderAlerts();
  else renderMarkets();
  byId('data-state').textContent = dataset.mode === 'snapshot'
    ? (Date.now() - Date.parse(dataset.generatedAt) > 8 * 3_600_000 ? 'Stale snapshot · ' : 'Snapshot · ') + new Date(dataset.generatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
    : dataset.mode === 'sample' ? 'Sample market data' : 'Market data · Coming soon';
  const delayed = Object.entries(dataset.sources ?? {}).filter(([, status]) => status === 'rejected').map(([source]) => source);
  byId('footer').textContent = dataset.mode === 'snapshot'
    ? 'Provider snapshots may be delayed. Watchlists, notes, and paper activity are saved in this browser.' + (delayed.length ? ' Latest refresh unavailable for ' + delayed.join(' and ') + '.' : '')
    : dataset.mode === 'sample' ? 'Sample prices, volumes, and filings are for preview.'
    : 'Live market search is coming soon. Saved watchlists, notes, and paper activity are still available.';
}

function route() {
  const key = location.hash.slice(1);
  view = Object.hasOwn(views, key) ? key : 'all';
  if (view === 'all') terminalDataset = null;
  visibleCount = pageSize();
  chain.value = '';
  search.value = '';
  recent.checked = false;
  tradeError = '';
  sort.value = ['crypto', 'listings'].includes(view) ? 'newest' : view === 'all' ? 'symbol' : 'volume';
  render();
  animateView();
}

async function loadSnapshot(refresh = false) {
  try {
    const response = await fetch('./api/market', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
    const payload = await response.json();
    if (payload.mode !== 'snapshot' || !Number.isFinite(Date.parse(payload.generatedAt)) || !Array.isArray(payload.assets) || !payload.assets.length || !Array.isArray(payload.filings)) return;
    if (refresh && (document.hidden || dialog.open || assetDialog.open ||
        !['all', 'stock', 'crypto', 'watch', 'listings'].includes(view))) return;
    if (payload.generatedAt === dataset.generatedAt && payload.intradayAt === dataset.intradayAt &&
        payload.cryptoAt === dataset.cryptoAt) return;
    const wasSample = dataset.mode === 'sample';
    dataset = payload;
    if (wasSample && assetDialog.open && locate(activeAssetId)) showAsset(locate(activeAssetId), assetTrigger, false);
    syncAssetLocation();
    if (!refresh) tradeDraft = {};
    render();
  } catch {
    // A static deployment can run entirely from sample data.
  }
}

if (new URLSearchParams(location.search).has('embedded')) document.querySelector('.compare-link').hidden = true;
byId('workspace-sync').addEventListener('click', renderSync);
byId('swap').addEventListener('click', renderSwap);
byId('wallet').addEventListener('click', renderWallet);
window.addEventListener('hashchange', () => { route(); syncAssetLocation(); });
window.addEventListener('popstate', syncAssetLocation);
byId('sidebar-toggle').addEventListener('click', event => {
  const shell = document.querySelector('.shell');
  const collapsed = shell.dataset.sidebar !== 'collapsed';
  shell.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
  event.currentTarget.setAttribute('aria-expanded', String(!collapsed));
  event.currentTarget.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
});
byId('global-search').addEventListener('submit', event => {
  event.preventDefault();
  const query = byId('global-query').value.trim();
  if (!query) return;
  history.pushState(null, '', '#all');
  route();
  search.value = query;
  render();
  search.closest("details").open = true;
  search.focus();
});
byId('notifications').addEventListener('click', () => {
  const notices = el('div', undefined, 'notification-list');
  for (const alert of read(keys.alerts, [])) {
    const asset = dataset.mode === 'snapshot' ? locate(alert.id) : null;
    if (asset?.price > 0 && (alert.direction === 'above' ? asset.price >= alert.target : asset.price <= alert.target)) {
      notices.append(el('p', alert.symbol + ' reached ' + price(alert.target) + ' · Snapshot ' + price(asset.price)));
    }
  }
  if (!notices.childElementCount) notices.append(el('p', 'No saved targets met in the current market snapshot.'));
  const alerts = el('a', 'Manage alerts', 'text-link');
  alerts.href = '#alerts';
  alerts.addEventListener('click', () => dialog.close());
  const accountNotices = el('section', undefined, 'notification-list');
  accountNotices.append(el('h3', 'Synced history'));
  openDialog('Notifications', notices, accountNotices, alerts);
  api('./api/notifications').then(({ items }) => {
    if (!items.length) accountNotices.append(el('p', 'No synced notifications yet.'));
    for (const item of items) {
      const message = el('p', item.asset_id + ' · ' + price(item.observed_price) + ' · ' + new Date(item.created_at).toLocaleString());
      accountNotices.append(message);
      if (!item.read_at) {
        const mark = action('Mark read', async () => {
          try {
            await api('./api/notifications?' + new URLSearchParams({ id: item.id }), { method: 'PUT' });
            mark.textContent = 'Read';
            mark.disabled = true;
          } catch (error) { message.textContent = error.message; }
        });
        accountNotices.append(mark);
      }
    }
  }).catch(error => accountNotices.append(el('p', error.message)));
});
function updateMarketFilters() {
  visibleCount = pageSize();
  render();
}
search.addEventListener('input', updateMarketFilters);
sort.addEventListener('change', updateMarketFilters);
chain.addEventListener('change', updateMarketFilters);
marketFilterForm.addEventListener('submit', event => {
  event.preventDefault();
  marketFilters = Object.fromEntries([...new FormData(marketFilterForm)].map(([key, value]) => [key, value.trim()]));
  updateMarketFilters();
});
marketFilterForm.addEventListener('reset', () => {
  marketFilters = {};
  updateMarketFilters();
});
recent.addEventListener('change', updateMarketFilters);
window.addEventListener('storage', event => {
  if (event.key === keys.watch) {
    watched.clear();
    for (const id of read(keys.watch, [])) watched.add(id);
    if (assetDialog.open) {
      watchChangedInDialog = true;
      return;
    }
    if (dialog.open) return;
    render();
  }
  if (event.key === keys.notes) {
    notes.clear();
    for (const [id, text] of read(keys.notes, [])) notes.set(id, text);
  }
});
route();
syncAssetLocation();
loadSnapshot();

let lastCachedRefresh = Date.now();
function refreshVisibleMarkets() {
  if (document.hidden || Date.now() - lastCachedRefresh < 60_000 || dialog.open || assetDialog.open) return;
  if (!['all', 'stock', 'crypto', 'watch', 'listings'].includes(view)) return;
  lastCachedRefresh = Date.now();
  loadSnapshot(true);
}
setInterval(refreshVisibleMarkets, 60_000);
document.addEventListener('visibilitychange', refreshVisibleMarkets);
