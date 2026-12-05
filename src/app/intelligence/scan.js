const form = document.getElementById('onda-scan');
const results = document.getElementById('scan-results');
const status = document.getElementById('scan-status');
const upload = document.querySelector('#scan-upload input');
const ocrNote = document.getElementById('scan-ocr-note');
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD',
  maximumFractionDigits: 8 });
const showMoney = amount => Number.isFinite(amount) ? dollars.format(amount) : 'Unavailable';
function add(parent, tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}
function renderAsset(asset) {
  const card = add(results, 'article', '');
  add(card, 'h3', [asset.symbol, asset.name, asset.chain].filter(Boolean).join(' · '));
  if (asset.address) add(card, 'p', 'Contract ' + asset.address);
  const change = Number.isFinite(asset.change) ? asset.change.toFixed(2) + '%' : 'unavailable';
  add(card, 'p', `${showMoney(asset.price)} · Daily change ${change}`);
  add(card, 'p', 'Market cap ' + showMoney(asset.marketCap) + (asset.capClass ? ' · ' + asset.capClass : ''));
  add(card, 'p', [asset.sector, asset.industry, asset.watched ? 'Watchlist' : '', asset.held ? 'Held' : ''].filter(Boolean).join(' · '));
  add(card, 'p', 'Source ' + (asset.source ?? 'unavailable') +
    (asset.quotedAt ? ' · Quote ' + new Date(asset.quotedAt).toLocaleString() : ' · Quote time unavailable'));
  add(card, 'p', `Opportunity ${asset.score.opportunity ?? 'unavailable'} · Risk ${asset.score.risk ?? 'unknown'} · Data confidence ${asset.score.confidence ?? 'unavailable'}`);
  const volume = Number.isFinite(asset.volume) ? asset.market === 'stock'
    ? asset.volume.toLocaleString() + ' shares' : showMoney(asset.volume) : 'Unavailable';
  add(card, 'p', 'Volume ' + volume + (asset.market === 'crypto' ? ' · Pool liquidity ' + showMoney(asset.liquidity) : ''));
  if (asset.observedAt) add(card, 'p', (asset.market === 'stock' ? 'First seen by OndaSheeT' : 'Pair creation') +
    ' · ' + new Date(asset.observedAt).toLocaleDateString());
  const warnings = add(card, 'ul', '');
  for (const flag of asset.flags) add(warnings, 'li', flag);
  if (!asset.flags.length) add(warnings, 'li', 'No matching flags in the available evidence.');
  for (const filing of asset.filings) {
    let source;
    try { source = new URL(filing.url); } catch { continue; }
    if (source.origin !== 'https://www.sec.gov') continue;
    add(card, 'a', `${filing.form} · ${filing.date}`).href = source.href;
  }
  if (asset.scenarios.length) {
    const details = add(card, 'details', '');
    add(details, 'summary', 'Hypothetical valuations');
    add(details, 'p', 'Implied market cap at unchanged share or token supply. These scenarios are hypothetical.');
    add(details, 'p', asset.scenarios.map(row => row.multiple + '× ' + showMoney(row.marketCap)).join(' · '));
  }
  add(card, 'a', 'Open research').href = './dashboard.html?' + new URLSearchParams({ asset: asset.id }) + '#all';
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const criteria = Object.fromEntries(new FormData(form));
  criteria.excludeElevated = form.elements.excludeElevated.checked;
  if (criteria.scope !== 'symbols') delete criteria.symbols;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  results.replaceChildren();
  results.setAttribute('aria-busy', 'true');
  status.textContent = 'Checking the shared market snapshot…';
  try {
    const response = await fetch('./api/intelligence/scan', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(criteria), signal: AbortSignal.timeout(12000)
    });
    const data = await response.json();
    if (!response.ok) {
      status.textContent = response.status === 401 ? 'Sign in to use OndaAI research.' : 'Stock and crypto research is temporarily unavailable. Please check back later.';
      return;
    }
    const updated = new Date(data.generatedAt);
    const stale = Date.now() - updated.getTime() > 8 * 3600000;
    if (!data.generatedAt) { status.textContent = 'Live stock and crypto research is coming soon.'; return; }
    status.textContent = `Showing ${data.results.length} of ${data.count} · ${stale ? 'Stale snapshot' : 'Snapshot'} ${updated.toLocaleString()}`;
    if (data.unmatched.length) add(results, 'p', 'Unavailable in snapshot: ' + data.unmatched.join(', '));
    if (data.ambiguous.length) add(results, 'p', 'Multiple matches. Verify exchange or contract in the market workspace: ' + data.ambiguous.join(', '));
    data.results.forEach(renderAsset);
  } catch (error) {
    status.textContent = 'Market research is not available right now. Live stock and crypto search is coming soon; please check back later.';
  } finally {
    results.removeAttribute('aria-busy');
    button.disabled = false;
  }
});

if (typeof globalThis.TextDetector === 'function' && typeof globalThis.createImageBitmap === 'function') {
  upload.parentElement.hidden = false;
  ocrNote.textContent = 'Screenshots stay on this device. Remove account details before choosing images and review all suggested symbols.';
  upload.addEventListener('change', async () => {
    const files = [...upload.files];
    upload.value = '';
    if (files.length > 4 || files.some(file => file.size > 5_000_000 || !/^image\/(png|jpeg|webp)$/.test(file.type))) {
      ocrNote.textContent = 'Choose up to four PNG, JPEG or WebP files of 5 MB or less.';
      return;
    }
    upload.disabled = true;
    try {
      const detector = new TextDetector();
      const symbols = new Set();
      for (const file of files) {
        const image = await createImageBitmap(file);
        try {
          if (image.width * image.height > 20_000_000) throw Error('Screenshot dimensions exceed the limit.');
          for (const line of await detector.detect(image)) {
            const candidate = line.rawValue?.trim();
            if (/^[A-Z][A-Z0-9.-]{0,9}$/.test(candidate)) symbols.add(candidate);
          }
        } finally { image.close(); }
      }
      if (symbols.size) {
        form.elements.symbols.value = [...symbols].slice(0, 50).join(', ');
        form.elements.scope.value = 'symbols';
      }
      ocrNote.textContent = symbols.size ? 'Review the proposed symbols before scanning. Remove anything that is not a ticker.'
        : 'No symbols extracted. Enter the symbols manually.';
    } catch {
      ocrNote.textContent = 'On-device text recognition is unavailable. Enter the symbols manually.';
    } finally { upload.disabled = false; }
  });
}
