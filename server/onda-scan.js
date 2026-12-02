const scopes = new Set(['market', 'watch', 'portfolio', 'symbols']);
const markets = new Set(['all', 'stock', 'crypto']);
const strategies = new Set(['opportunity', 'momentum', 'risk', 'recent']);
const symbolPattern = /^[A-Z0-9][A-Z0-9.-]{0,14}$/;
const capRanges = [['Mega-cap', 200e9], ['Large-cap', 10e9], ['Mid-cap', 2e9],
  ['Small-cap', 300e6], ['Micro-cap', 50e6], ['Nano-cap', 0]];

export function scanFilters(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const scope = input.scope ?? 'market';
  const market = input.market ?? 'all';
  const strategy = input.strategy ?? 'opportunity';
  if (!scopes.has(scope) || !markets.has(market) || !strategies.has(strategy)) return null;
  const text = input.symbols ?? '';
  if (typeof text !== 'string' || text.length > 1000) return null;
  const symbols = [...new Set(text.toUpperCase().split(/[\s,]+/).filter(Boolean))];
  if (symbols.length > 50 || symbols.some(symbol => !symbolPattern.test(symbol)) ||
      (scope === 'symbols' && !symbols.length)) return null;
  const filter = { scope, market, strategy, symbols };
  for (const key of ['minPrice', 'maxPrice', 'minCap', 'maxCap']) {
    const raw = input[key];
    if (raw === undefined || raw === '') continue;
    if (typeof raw !== 'string' || !/^\d{1,17}(\.\d{1,12})?$/.test(raw)) return null;
    filter[key] = Number(raw);
    if (!Number.isFinite(filter[key]) || filter[key] > Number.MAX_SAFE_INTEGER) return null;
  }
  if (filter.minPrice > filter.maxPrice || filter.minCap > filter.maxCap) return null;
  for (const key of ['sector', 'industry']) {
    const value = input[key] ?? '';
    if (typeof value !== 'string' || value.length > 80) return null;
    filter[key] = value.trim().toLowerCase();
  }
  if (input.excludeElevated !== undefined && typeof input.excludeElevated !== 'boolean') return null;
  filter.excludeElevated = input.excludeElevated === true;
  if (input.recentDays && !['1', '7', '30'].includes(input.recentDays)) return null;
  filter.recentDays = Number(input.recentDays || 0);
  return filter;
}

function inRange(value, lower, upper) {
  if (lower === undefined && upper === undefined) return true;
  return Number.isFinite(value) && (lower === undefined || value >= lower) && (upper === undefined || value <= upper);
}

export function scanSnapshot(snapshot, filter, { watch = [], holdings = [], evidenceFor, scoreAsset }) {
  const watchIds = new Set(watch);
  const holdingIds = new Set(holdings.map(item => item.id));
  const symbols = new Set(filter.symbols);
  const matches = new Map();
  const rows = [];
  const collected = Date.parse(snapshot.generatedAt);
  const filingsByAsset = new Map();
  for (const filing of snapshot.filings ?? []) {
    if (!filingsByAsset.has(filing.assetId)) filingsByAsset.set(filing.assetId, []);
    filingsByAsset.get(filing.assetId).push(filing);
  }
  for (const asset of snapshot.assets) {
    if (filter.market !== 'all' && asset.market !== filter.market) continue;
    if (filter.scope === 'watch' && !watchIds.has(asset.id)) continue;
    if (filter.scope === 'portfolio' && !holdingIds.has(asset.id)) continue;
    if (filter.scope === 'symbols') {
      const symbol = asset.symbol?.toUpperCase();
      if (!symbols.has(symbol)) continue;
      if (!matches.has(symbol)) matches.set(symbol, new Set());
      matches.get(symbol).add(asset.id);
    }
    if (!inRange(asset.price, filter.minPrice, filter.maxPrice) ||
        !inRange(asset.marketCap, filter.minCap, filter.maxCap) ||
        (filter.sector && asset.sector?.toLowerCase() !== filter.sector) ||
        (filter.industry && asset.industry?.toLowerCase() !== filter.industry)) continue;
    const observed = asset.market === 'stock' ? asset.firstSeen : asset.createdAt;
    if (filter.recentDays && (!Number.isFinite(observed) || observed > collected ||
        collected - observed > filter.recentDays * 86400000)) continue;
    const filings = filingsByAsset.get(asset.id) ?? [];
    const evidence = evidenceFor(asset, filings);
    const score = asset.score ?? scoreAsset(asset, evidence);
    if (filter.excludeElevated && (score.risk === null || score.risk === undefined || score.risk >= 45)) continue;
    const cap = Number.isFinite(asset.marketCap) && asset.marketCap > 0 ? asset.marketCap : null;
    rows.push({
      id: asset.id, symbol: asset.symbol, name: asset.name ?? null, market: asset.market,
      chain: asset.chain ?? null, address: asset.address ?? null,
      price: asset.price ?? null, change: asset.change ?? null, marketCap: cap,
      capClass: cap && asset.market === 'stock' ? capRanges.find(([, minimum]) => cap >= minimum)[0] : null,
      volume: asset.volume ?? null, liquidity: asset.liquidity ?? null,
      shareHistory: asset.shareHistory ?? null, sector: asset.sector ?? null, industry: asset.industry ?? null,
      observedAt: Number.isFinite(observed) && observed <= collected ? observed : null,
      source: asset.source ?? null, quotedAt: asset.quotedAt ?? null, score, flags: evidence.flags,
      filings: filings.slice(0, 3).map(({ form, date, url }) => ({ form, date, url })),
      watched: watchIds.has(asset.id), held: holdingIds.has(asset.id),
      scenarios: cap === null || cap > Number.MAX_SAFE_INTEGER / 20 ? [] :
        [2, 5, 10, 20].map(multiple => ({ multiple, marketCap: cap * multiple }))
    });
  }
  const ambiguous = [...matches].filter(([, ids]) => ids.size > 1).map(([symbol]) => symbol);
  // Exact symbol matching is insufficient to select one of several contracts.
  const unresolved = new Set(ambiguous);
  const ranked = rows.filter(row => !unresolved.has(row.symbol?.toUpperCase()));
  const rank = row => filter.strategy === 'recent' ? row.observedAt ?? -1 : row.score[filter.strategy] ?? -1;
  ranked.sort((a, b) => rank(b) - rank(a) ||
    (b.score.confidence ?? -1) - (a.score.confidence ?? -1) || a.id.localeCompare(b.id));
  return {
    generatedAt: snapshot.generatedAt, intradayAt: snapshot.intradayAt, cryptoAt: snapshot.cryptoAt,
    count: ranked.length, results: ranked.slice(0, 50),
    unmatched: filter.scope === 'symbols' ? filter.symbols.filter(symbol => !matches.has(symbol)) : [],
    ambiguous
  };
}
