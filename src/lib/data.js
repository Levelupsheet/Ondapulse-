const hour = 3_600_000;
export const demo = {
  mode: 'sample',
  assets: [
    { id: 'stock:EXA', symbol: 'EXA', name: 'Example AI Systems', market: 'stock', price: 12.4, change: 12.88, volume: 31_700_000, exchange: 'NASDAQ' },
    { id: 'stock:EXB', symbol: 'EXB', name: 'Example BioLabs', market: 'stock', price: 2.16, change: -3.2, volume: 7_400_000, exchange: 'NYSE' },
    { id: 'stock:EXE', symbol: 'EXE', name: 'Example Energy', market: 'stock', price: 5.08, change: 4.37, volume: 6_200_000, exchange: 'NYSE' },
    { id: 'stock:EXR', symbol: 'EXR', name: 'Example Robotics', market: 'stock', price: 0.82, change: 7.06, volume: 2_100_000, exchange: 'NASDAQ', firstSeen: Date.now() - 24 * hour },
    { id: 'crypto:ETH', symbol: 'ETH', name: 'Ethereum', market: 'crypto', price: 2850, change: 2.34, volume: 17_600_000, liquidity: 28_000_000, chain: 'ethereum' },
    { id: 'crypto:SOL', symbol: 'SOL', name: 'Solana', market: 'crypto', price: 144.28, change: 5.87, volume: 4_400_000, liquidity: 14_000_000, chain: 'solana' },
    { id: 'crypto:EXM', symbol: 'EXM', name: 'Example Meme Token', market: 'crypto', price: 0.004812, change: -8.42, volume: 940_000, liquidity: 12_500, chain: 'base', createdAt: Date.now() - 8 * hour },
    { id: 'crypto:EXW', symbol: 'EXW', name: 'Example Wave Token', market: 'crypto', price: 0.0182, change: 18.64, volume: 280_000, liquidity: 89_000, chain: 'solana', createdAt: Date.now() - 30 * hour }
  ],
  filings: [
    { assetId: 'stock:EXA', symbol: 'EXA', form: '8-K', date: '2026-11-25', title: 'Current report', category: 'Company update' },
    { assetId: 'stock:EXB', symbol: 'EXB', form: 'S-1', date: '2026-11-24', title: 'Securities registration', category: 'Registration' },
    { assetId: 'stock:EXE', symbol: 'EXE', form: '10-Q', date: '2026-11-23', title: 'Quarterly report', category: 'Financial statement' }
  ]
};

export function selectAssets(assets, { view, query, sort, watched, stockVolumeInShares = false, recentOnly = false, chain = '', filters = {} }) {
  const term = query.trim().toLowerCase();
  const turnover = asset => asset.volume == null ? -Infinity : stockVolumeInShares && asset.market === 'stock' ? asset.volume * (asset.price ?? 0) : asset.volume;
  const order = {
    volume: (a, b) => turnover(b) - turnover(a),
    change: (a, b) => (b.change ?? -Infinity) - (a.change ?? -Infinity),
    symbol: (a, b) => a.symbol.localeCompare(b.symbol),
    newest: (a, b) => (b.createdAt ?? b.firstSeen ?? 0) - (a.createdAt ?? a.firstSeen ?? 0)
  }[sort];
  return assets.filter(asset =>
    matchesMarketFilters(asset, filters) &&
    (!chain || asset.chain === chain) &&
    (view === 'all' || (view === 'watch' ? watched.has(asset.id) : asset.market === view)) &&
    (!recentOnly || signals(asset).some(flag => flag.startsWith('First seen') || flag.startsWith('Pair under'))) &&
    [asset.symbol, asset.name, asset.chain, asset.venueId, asset.address].filter(Boolean).join(' ').toLowerCase().includes(term)
  ).sort((a, b) => order(a, b) || a.symbol.localeCompare(b.symbol));
}

export function matchesMarketFilters(asset, filters) {
  if (filters.type && (asset.securityType ?? (asset.market === 'crypto' ? 'token' : 'unknown')) !== filters.type) return false;
  if (filters.sector && asset.sector?.toLowerCase() !== filters.sector.toLowerCase()) return false;
  const limits = [
    [filters.minPrice, asset.price, (value, limit) => value >= limit],
    [filters.maxPrice, asset.price, (value, limit) => value <= limit],
    [filters.minCap, asset.marketCap, (value, limit) => value >= limit],
    [filters.minVolume, asset.volume, (value, limit) => value >= limit],
    [filters.minMomentum, asset.change, (value, limit) => value >= limit],
    [filters.minScore, asset.score?.opportunity, (value, limit) => value >= limit],
    [filters.minRisk, asset.score?.risk, (value, limit) => value >= limit]
  ];
  return limits.every(([raw, value, compare]) => raw === undefined || raw === '' ||
    (Number.isFinite(value) && Number.isFinite(Number(raw)) && compare(value, Number(raw))));
}

export function signals(asset, now = Date.now()) {
  const flags = [];
  if (asset.market === 'stock' && asset.firstSeen && now >= asset.firstSeen && now - asset.firstSeen < 7 * 24 * hour) flags.push('First seen by OndaPulse in the past week');
  if (asset.market === 'stock' && asset.price > 0 && asset.price < 5) flags.push('Price under $5');
  if (asset.market === 'crypto' && Number.isFinite(asset.liquidity) && asset.liquidity < 50_000) flags.push('Pool liquidity under $50K');
  if (asset.market === 'crypto' && asset.createdAt && now >= asset.createdAt && now - asset.createdAt < 48 * hour) flags.push('Pair under 48 hours old');
  if (Math.abs(asset.change) >= 15) flags.push('24h move of 15% or more');
  return flags;
}

export function paperTradesKey(mode) {
  return 'ondapulse.trades.v1' + (mode === 'snapshot' ? '.snapshot' : '');
}

function remainingCost(position, remaining) {
  return remaining > 0 ? Math.round(position.cost * remaining / position.units) : 0;
}

export function paperTradeHistory(trades, assets) {
  const quotes = new Map(assets.map(asset => [asset.id, asset]));
  const holdings = new Map();
  return trades.map(trade => {
    const position = holdings.get(trade.id) ?? { units: 0, cost: 0 };
    const quote = quotes.get(trade.id);
    if (trade.side === 'buy') {
      holdings.set(trade.id, { units: position.units + trade.units, cost: position.cost + trade.cents });
      return { ...trade, invested: trade.cents };
    }
    const remaining = position.units - trade.units;
    const cost = remainingCost(position, remaining);
    holdings.set(trade.id, { units: remaining, cost });
    const invested = position.cost - cost;
    const marked = Math.round(quote?.price * trade.units / 100);
    const heldValue = quote?.price > 0 && Number.isSafeInteger(marked) ? marked : null;
    return {
      ...trade, invested, realized: trade.cents - invested, heldValue,
      difference: heldValue === null ? null : heldValue - trade.cents,
      latestPrice: heldValue === null ? null : quote.price,
      quotedAt: quote?.quotedAt
    };
  });
}

export function paperPerformance(trades, assets) {
  const sales = paperTradeHistory(trades, assets).filter(trade => trade.side === 'sell');
  let gains = 0;
  let losses = 0;
  let wins = 0;
  let losingSales = 0;
  for (const sale of sales) {
    if (sale.realized > 0) {
      wins++;
      gains += sale.realized;
    } else if (sale.realized < 0) {
      losingSales++;
      losses -= sale.realized;
    }
  }
  const account = paperAccount(trades, assets);
  const unrealized = account.holdings.some(item => item.value === null) ? null :
    account.holdings.reduce((sum, item) => sum + item.value - item.cost, 0);
  return { sales: sales.length, realized: gains - losses, unrealized,
    winRate: sales.length ? wins / sales.length : null,
    averageGain: wins ? Math.round(gains / wins) : null,
    averageLoss: losingSales ? Math.round(losses / losingSales) : null,
    profitFactor: losses ? gains / losses : null,
    totalReturn: account.equity === null ? null : (account.equity - 1_000_000) / 1_000_000 };
}

export function paperAccount(trades, assets, startingCents = 1_000_000) {
  let cash = startingCents;
  const positions = new Map();
  for (const trade of trades) {
    const position = positions.get(trade.id) ?? { units: 0, cost: 0 };
    if (trade.side === 'buy') {
      positions.set(trade.id, { units: position.units + trade.units, cost: position.cost + trade.cents });
      cash -= trade.cents;
    } else {
      const remaining = position.units - trade.units;
      const cost = remainingCost(position, remaining);
      if (remaining > 0) positions.set(trade.id, { units: remaining, cost });
      else positions.delete(trade.id);
      cash += trade.cents;
    }
  }
  const lookup = new Map(assets.map(asset => [asset.id, asset]));
  const holdings = [...positions].map(([id, position]) => {
    const asset = lookup.get(id);
    const price = asset?.price;
    return { id, symbol: asset?.symbol ?? trades.find(trade => trade.id === id).symbol, ...position, value: price > 0 ? Math.round(price * position.units / 10_000 * 100) : null };
  });
  return { cash, holdings, equity: holdings.some(item => item.value === null) ? null : holdings.reduce((sum, item) => sum + item.value, cash) };
}

export function makePaperTrade({ account, asset, side, quantity, now = new Date() }) {
  const value = Number(quantity);
  const units = Math.round(value * 10_000);
  if (!['buy', 'sell'].includes(side)) throw new Error('Choose buy or sell.');
  if (!asset || !Number.isFinite(asset.price) || asset.price <= 0) throw new Error('A price is unavailable for this asset.');
  if (!Number.isSafeInteger(units) || units <= 0 || Math.abs(value - units / 10_000) > 1e-10) throw new Error('Enter a positive quantity with up to four decimal places.');
  const cents = Math.round(asset.price * units / 10_000 * 100);
  if (!Number.isSafeInteger(cents) || cents < 1) throw new Error('Trade value must be at least $0.01 and within the simulator limit.');
  if (side === 'buy' && cents > account.cash) throw new Error('This order exceeds your available paper cash.');
  const position = account.holdings.find(item => item.id === asset.id);
  if (side === 'sell' && units > (position?.units ?? 0)) throw new Error('This order exceeds your paper position.');
  return { id: asset.id, symbol: asset.symbol, side, units, cents, price: asset.price, date: now.toISOString() };
}
