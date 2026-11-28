import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { discoverCrypto, discoverFilings, refreshCrypto, quoteStocks, stockUniverse, stockMarketOpen } from './providers.js';

import { scoreAsset } from '../dist/score.js';
import { evaluatePriceAlerts } from './alerts.js';
import { updateStockCatalog } from './catalog.js';

const kind = process.argv[2];
if (!['full', 'intraday', 'crypto'].includes(kind)) throw new Error('Usage: npm run scan -- full|intraday|crypto');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

function rank(assets) {
  return assets.filter(asset => asset.market === 'stock' && asset.price > 0)
    .sort((a, b) => activity(b) - activity(a) || a.symbol.localeCompare(b.symbol)).slice(0, 100);
}

function activity(asset) {
  return Math.log1p(Math.max(0, asset.price * (asset.volume ?? 0))) + Math.min(10, Math.abs(asset.change ?? 0) / 5);
}

async function lockAndPrepare() {
  const lock = await client.query('SELECT pg_try_advisory_lock(818201) AS obtained');
  if (!lock.rows[0].obtained) {
    console.info('Another market scan is active.');
    return false;
  }
  if (kind === 'intraday' && process.env.ONDAPULSE_MARKET_HOURS_ONLY === '1' && !(await stockMarketOpen())) {
    console.info('US equity market is closed. Intraday refresh skipped.');
    return false;
  }
  await client.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  await client.query(
    `INSERT INTO market_job_health(kind,last_started_at,outcome) VALUES($1,now(),'running')
     ON CONFLICT(kind) DO UPDATE SET last_started_at=now(),last_finished_at=NULL,outcome='running'`, [kind]);
  return true;
}

async function scan() {
  if (kind === 'full') await client.query('DELETE FROM account_sessions WHERE expires_at <= now()');
  const result = await client.query("SELECT * FROM market_snapshots WHERE kind = 'full'");
  const parent = result.rows[0];
  let payload;
  if (kind === 'crypto') {
    if (!parent) throw new Error('Run a full scan first.');
    const prior = await client.query("SELECT payload FROM market_snapshots WHERE kind='crypto' AND parent_generated_at=$1",
      [parent.generated_at]);
    const tracked = [...new Map([...parent.payload.assets, ...(prior.rows[0]?.payload.assets ?? [])].map(asset => [asset.id, asset])).values()];
    const refreshed = await refreshCrypto(tracked);
    let discoveries = [];
    if (process.env.ONDAPULSE_FAST_TOKEN_DISCOVERY === '1') {
      try { discoveries = await discoverCrypto(10); }
      catch (error) { console.warn('Emerging token discovery unavailable. ' + error.message); }
    }
    const assets = [...new Map([...refreshed, ...discoveries].map(asset => [asset.id, asset])).values()];
    if (!assets.length) throw new Error('Crypto refresh returned no priced tracked assets.');
    payload = { assets, sources: { crypto: 'fulfilled' } };
  } else if (kind === 'intraday') {
    if (!parent) throw new Error('Run a full scan first.');
    const stocks = rank(parent.payload.assets);
    payload = { assets: await quoteStocks(stocks.map(({ id, market, symbol, name, exchange, firstSeen }) => ({ id, market, symbol, name, exchange, firstSeen }))) };
  } else {
    const previous = new Map((parent?.payload.assets ?? []).filter(asset => asset.market === 'stock').map(asset => [asset.id, asset]));
    const now = Date.now();
    const universe = (await stockUniverse()).map(asset => ({ ...asset, firstSeen: previous.has(asset.id) ? previous.get(asset.id).firstSeen : parent ? now : undefined }));
    const assets = await quoteStocks(universe);
    if (!assets.some(asset => asset.price > 0)) throw new Error('Alpaca returned no priced stocks.');
    await updateStockCatalog(client, universe);
    const ranked = rank(assets);
    const [crypto, filings] = await Promise.allSettled([discoverCrypto(), discoverFilings([...new Map([...assets.filter(asset => asset.firstSeen && now - asset.firstSeen < 7 * 86_400_000).slice(0, 25), ...ranked.slice(0, 25)].map(asset => [asset.id, asset])).values()])]);
    const sources = { stocks: 'updated', crypto: crypto.status, filings: filings.status };
    for (const provider of [crypto, filings]) if (provider.status === 'rejected') console.error(provider.reason.message);
    const oldShares = new Map((parent?.payload.assets ?? []).filter(asset => asset.shareHistory).map(asset => [asset.id, asset.shareHistory]));
    const researched = assets.map(asset => {
      const shareHistory = filings.status === 'fulfilled' ? filings.value.histories[asset.id] ?? oldShares.get(asset.id) : oldShares.get(asset.id);
      return shareHistory ? { ...asset, shareHistory } : asset;
    });
    payload = {
      assets: [...researched, ...(crypto.status === 'fulfilled' ? crypto.value : parent?.payload.assets.filter(asset => asset.market === 'crypto') ?? [])],
      filings: filings.status === 'fulfilled' ? filings.value.filings : parent?.payload.filings ?? [],
      sources
    };
  }
  const filingEvidence = new Map();
  for (const filing of payload.filings ?? parent?.payload.filings ?? []) {
    const evidence = filingEvidence.get(filing.assetId) ?? { filingForms: [], offeringForms: [] };
    evidence.filingForms.push(filing.form);
    if (filing.category === 'Offering') evidence.offeringForms.push(filing.form);
    filingEvidence.set(filing.assetId, evidence);
  }
  const originals = kind === 'full' ? new Map() : new Map(parent.payload.assets.map(asset => [asset.id, asset]));
  payload.assets = payload.assets.map(asset => ({
    ...asset, score: scoreAsset({ ...originals.get(asset.id), ...asset }, filingEvidence.get(asset.id))
  }));
  await client.query(
    `INSERT INTO asset_score_history(asset_id,observed_at,scan_kind,score)
     SELECT id,now(),$2,score FROM jsonb_to_recordset($1::jsonb) AS item(id text,score jsonb)
     ON CONFLICT DO NOTHING`, [JSON.stringify(payload.assets.map(({ id, score }) => ({ id, score }))),kind]);
  if (kind === 'full') await client.query("DELETE FROM asset_score_history WHERE observed_at < now() - interval '90 days'");
  await client.query(
    `INSERT INTO market_snapshots(kind, generated_at, parent_generated_at, payload)
     VALUES ($1, now(), $2, $3)
     ON CONFLICT (kind) DO UPDATE SET generated_at = excluded.generated_at,
       parent_generated_at = excluded.parent_generated_at, payload = excluded.payload`,
    [kind, kind === 'full' ? null : parent.generated_at, JSON.stringify(payload)]
  );
  const observed = payload.assets.filter(asset => Number.isFinite(asset.price) && asset.price > 0 &&
    (asset.market !== 'crypto' || payload.sources?.crypto === 'fulfilled'))
    .map(asset => ({ id: asset.id, price: asset.price, quoted_at: asset.quotedAt ?? null }));
  await client.query(
    `INSERT INTO market_price_observations(asset_id,observed_at,price)
     SELECT id, COALESCE(quoted_at, now()), price
     FROM jsonb_to_recordset($1::jsonb) AS record(id text, price double precision, quoted_at timestamptz)
     ON CONFLICT DO NOTHING`, [JSON.stringify(observed)]);
  await evaluatePriceAlerts(client, observed.filter(quote => !quote.quoted_at || Date.parse(quote.quoted_at) >= Date.now() - 8 * 3_600_000));
  if (kind === 'full') await client.query("DELETE FROM market_price_observations WHERE observed_at < now() - interval '30 days'");
  console.info(kind + ' market snapshot saved.');
}

try {
  if (await lockAndPrepare()) {
    try {
      await client.query('BEGIN');
      await scan();
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      await client.query("UPDATE market_job_health SET last_finished_at=now(),outcome='failed' WHERE kind=$1", [kind]);
      throw error;
    }
    await client.query(
      "UPDATE market_job_health SET last_finished_at=now(),last_success_at=now(),outcome='success' WHERE kind=$1", [kind]);
  }
} finally {
  await client.end();
}
