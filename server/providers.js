import { stockDirectory } from './security-directory.js';

const stockRest = 'https://paper-api.alpaca.markets';
const stockData = 'https://data.alpaca.markets';
const dex = 'https://api.dexscreener.com';
const officialSheet = {chainId:'base',tokenAddress:'0xe2a762499bC8553C9103314d19D4a16a8A9aCccc'};
const sec = 'https://www.sec.gov';
const number = value => value !== null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
const change = (value, base) => value > 0 && base > 0 ? (value / base - 1) * 100 : null;

const nextRequest = new Map();
const providerSpacing = new Map([
  ['data.alpaca.markets', 330], ['paper-api.alpaca.markets', 330],
  ['api.dexscreener.com', 275], ['www.sec.gov', 250], ['data.sec.gov', 250]
]);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function get(url, headers) {
  const host = new URL(url).hostname;
  for (let attempt = 0; attempt < 3; attempt++) {
    const now = Date.now();
    const slot = Math.max(now, nextRequest.get(host) ?? now);
    nextRequest.set(host, slot + (providerSpacing.get(host) ?? 0));
    if (slot > now) await sleep(slot - now);
    let response;
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
    } catch {
      if (attempt === 2) throw new Error(host + ' request failed.');
    }
    if (response?.ok) return response.json();
    if (response && ((response.status !== 429 && response.status < 500) || attempt === 2)) {
      throw new Error(host + ' returned HTTP ' + response.status);
    }
    const seconds = Number(response?.headers.get('retry-after'));
    await sleep(seconds > 0 ? Math.min(seconds, 60) * 1000 : 1000 * 2 ** attempt);
  }
}

export async function stockMarketOpen() {
  const clock = await get(stockRest + '/v2/clock', alpacaHeaders());
  if (typeof clock.is_open !== 'boolean') throw new Error('Alpaca clock response is unavailable.');
  return clock.is_open;
}

function alpacaHeaders() {
  const key = process.env.ALPACA_KEY_ID;
  const secret = process.env.ALPACA_SECRET_KEY;
  if (!key || !secret) throw new Error('Alpaca credentials are required for stock ingestion.');
  return { 'APCA-API-KEY-ID': key, 'APCA-API-SECRET-KEY': secret };
}

export async function stockUniverse() {
  const data = await get(stockRest + '/v2/assets?status=active&asset_class=us_equity', alpacaHeaders());
  let directory = new Map();
  if (process.env.ONDAPULSE_SECURITY_DIRECTORY === '1') {
    try { directory = await stockDirectory(); }
    catch (error) { console.warn(error.message); }
  }
  return data.filter(item => item.exchange && item.exchange !== 'OTC').map(item => ({
    id: 'stock:' + item.symbol, market: 'stock', symbol: item.symbol, name: item.name, exchange: item.exchange, providerId: item.id ?? null,
    securityType: directory.get(item.symbol) ?? null,
    securityTypeSource: directory.has(item.symbol) ? 'Nasdaq Trader directory' : null
  }));
}

export function applyStockQuote(asset, snapshot, feed) {
  const price = number(snapshot?.latestTrade?.p) ?? number(snapshot?.dailyBar?.c);
  const bid = number(snapshot?.latestQuote?.bp);
  const ask = number(snapshot?.latestQuote?.ap);
  return {
    ...asset,
    price, spread: ask >= bid && bid > 0 ? ask - bid : null,
    change: change(price, number(snapshot?.prevDailyBar?.c)),
    volume: number(snapshot?.dailyBar?.v),
    quotedAt: snapshot?.latestTrade?.t ?? snapshot?.dailyBar?.t ?? null,
    feed, source: 'Alpaca',
    delayed: feed === 'delayed_sip' ? true : null
  };
}

export async function quoteStocks(universe) {
  const headers = alpacaHeaders();
  const feed = process.env.ALPACA_FEED || 'iex';
  const quoted = [];
  for (let offset = 0; offset < universe.length; offset += 100) {
    const batch = universe.slice(offset, offset + 100);
    const params = new URLSearchParams({ symbols: batch.map(asset => asset.symbol).join(','), feed });
    const data = await get(stockData + '/v2/stocks/snapshots?' + params, headers);
    for (const asset of batch) quoted.push(applyStockQuote(asset, data[asset.symbol], feed));
  }
  return quoted;
}

export function selectPair(profile, pairs) {
  const sameAddress = address => profile.chainId === 'solana' ? address === profile.tokenAddress
    : address?.toLowerCase() === profile.tokenAddress.toLowerCase();
  const match = pairs.filter(pair => pair.chainId === profile.chainId && sameAddress(pair.baseToken?.address) && number(pair.priceUsd) > 0);
  const pair = match.sort((a, b) => (number(b.liquidity?.usd) ?? 0) - (number(a.liquidity?.usd) ?? 0))[0];
  if (!pair) return null;
  return {
    id: 'crypto:' + profile.chainId + ':' + profile.tokenAddress, market: 'crypto',
    symbol: pair.baseToken.symbol, name: pair.baseToken.name, address: profile.tokenAddress, pairAddress:pair.pairAddress ?? null, buys24h:number(pair.txns?.h24?.buys), sells24h:number(pair.txns?.h24?.sells), quotedAt:new Date().toISOString(),
    chain: profile.chainId, source: 'DEX Screener', venueId: pair.dexId ?? null, url: pair.url, price: number(pair.priceUsd), change: number(pair.priceChange?.h24),
    volume: number(pair.volume?.h24), marketCap: number(pair.marketCap), fdv: number(pair.fdv), liquidity: number(pair.liquidity?.usd), createdAt: number(pair.pairCreatedAt)
  };
}

export async function discoverCrypto(limit = 40) {
  const profiles = await get(dex + '/token-profiles/latest/v1');
  if (!Array.isArray(profiles)) throw Error('Invalid DEX Screener profiles');
  const candidates = new Map([[officialSheet.chainId + ':' + officialSheet.tokenAddress.toLowerCase(),officialSheet]]);
  const priority = new Set(['base', 'solana', 'ethereum']);
  for (const profile of [...profiles].sort((a, b) => Number(priority.has(b.chainId)) - Number(priority.has(a.chainId)))) {
    if (profile.tokenAddress && profile.chainId && !(profile.chainId==='base' && profile.tokenAddress.toLowerCase()===officialSheet.tokenAddress.toLowerCase())) candidates.set(profile.chainId + ':' + (profile.chainId==='solana'?profile.tokenAddress:profile.tokenAddress.toLowerCase()), profile);
    if (candidates.size >= limit) break;
  }
  const results = [];
  for (const profile of candidates.values()) {
    const chain = encodeURIComponent(profile.chainId);
    const address = encodeURIComponent(profile.tokenAddress);
    let pairs;
    try { pairs = await get(dex + '/token-pairs/v1/' + chain + '/' + address); } catch (error) { console.warn(error.message); continue; }
    const result = selectPair(profile, pairs);
    if (result) results.push(result);
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  return results;
}

export async function refreshCrypto(previous) {
  const groups = new Map();
  const tracked = previous.filter(asset => asset.market === 'crypto' && asset.address)
    .sort((a,b) => Number(b.chain==='base' && b.address.toLowerCase()===officialSheet.tokenAddress.toLowerCase())-Number(a.chain==='base' && a.address.toLowerCase()===officialSheet.tokenAddress.toLowerCase()) || (b.volume ?? 0) - (a.volume ?? 0)).slice(0, 100);
  for (const asset of tracked) {
    const group = groups.get(asset.chain) ?? [];
    group.push(asset);
    groups.set(asset.chain, group);
  }
  const updated = [];
  for (const [chain, group] of groups) {
    for (let offset = 0; offset < group.length; offset += 30) {
      const batch = group.slice(offset, offset + 30);
      const pairs = await get(dex + '/tokens/v1/' + encodeURIComponent(chain) + '/' +
        batch.map(asset => encodeURIComponent(asset.address)).join(','));
      for (const asset of batch) {
        const next = selectPair({ chainId: chain, tokenAddress: asset.address }, pairs);
        if (next) updated.push(next);
      }
    }
  }
  return updated;
}

const forms = new Map([
  ['S-1', ['Securities registration', 'Registration']], ['S-1/A', ['Amended securities registration', 'Registration']],
  ['F-1', ['Foreign issuer registration', 'Registration']], ['F-1/A', ['Amended foreign issuer registration', 'Registration']],
  ['EFFECT', ['Notice of effectiveness', 'Registration']],
  ['424B4', ['Final prospectus', 'Registration']], ['424B5', ['Prospectus supplement', 'Offering']],
  ['8-K', ['Current report', 'Company update']], ['6-K', ['Foreign issuer report', 'Company update']],
  ['10-K', ['Annual report', 'Financial statement']], ['10-Q', ['Quarterly report', 'Financial statement']]
]);

export function filingsFromRecent(recent, issuer, asset) {
  return (recent?.form ?? []).flatMap((form, index) => {
    const type = forms.get(form);
    const accession = recent.accessionNumber?.[index]?.replaceAll('-', '');
    const path = recent.primaryDocument?.[index];
    const date = recent.filingDate?.[index];
    if (!type || !/^\d{18}$/.test(accession ?? '') || !path || !date) return [];
    return [{
      assetId: asset.id, symbol: asset.symbol, form, date, title: type[0], category: type[1],
      url: sec + '/Archives/edgar/data/' + issuer + '/' + accession + '/' + encodeURIComponent(path)
    }];
  }).slice(0, 8);
}

export function shareHistory(facts) {
  const entries = facts?.dei?.EntityCommonStockSharesOutstanding?.units?.shares ?? [];
  const latestByDate = new Map();
  for (const entry of entries) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.end ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(entry.filed ?? '') ||
      entry.start || !['10-K', '10-K/A', '10-Q', '10-Q/A'].includes(entry.form) || !Number.isSafeInteger(entry.val) || entry.val < 1) continue;
    const previous = latestByDate.get(entry.end);
    if (!previous || entry.filed >= previous.filed) latestByDate.set(entry.end, entry);
  }
  const [latest, previous] = [...latestByDate.values()].sort((a, b) => b.end.localeCompare(a.end));
  if (!previous) return null;
  return { current: latest.val, currentDate: latest.end, previous: previous.val, previousDate: previous.end };
}

export async function discoverFilings(assets) {
  const identity = process.env.SEC_USER_AGENT;
  if (!identity) throw new Error('SEC_USER_AGENT with organization and contact email is required.');
  const headers = { 'User-Agent': identity };
  const directory = Object.values(await get(sec + '/files/company_tickers.json', headers));
  const byTicker = new Map(directory.map(item => [item.ticker, item.cik_str]));
  const filings = [];
  const seen = new Set();
  const histories = {};
  for (const asset of assets) {
    const issuer = byTicker.get(asset.symbol.replaceAll('.', '-'));
    if (!issuer || seen.has(issuer)) continue;
    seen.add(issuer);
    const cik = 'CIK' + String(issuer).padStart(10, '0') + '.json';
    const item = await get('https://data.sec.gov/submissions/' + cik, headers);
    filings.push(...filingsFromRecent(item.filings?.recent, issuer, asset));
    await new Promise(resolve => setTimeout(resolve, 250));
    try {
      const companyFacts = await get('https://data.sec.gov/api/xbrl/companyfacts/' + cik, headers);
      const history = shareHistory(companyFacts.facts);
      if (history) histories[asset.id] = history;
    } catch (error) {
      console.warn('Share counts unavailable for ' + asset.symbol + '. ' + error.message);
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  return { filings: filings.sort((a, b) => b.date.localeCompare(a.date)), histories };
}

