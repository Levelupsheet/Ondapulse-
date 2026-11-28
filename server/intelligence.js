import { createHash } from 'node:crypto';

function key(parts) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

export function intelligenceEvents(snapshot, watched, notifications) {
  const watch = new Set(watched);
  const events = new Map();
  function add(identity, event) {
    if (!Number.isFinite(Date.parse(event.time))) return;
    const id = key(identity);
    events.set(id, { ...event, id, watched: watch.has(event.assetId) });
  }
  for (const filing of snapshot?.filings ?? []) {
    add(['sec', filing.assetId, filing.url ?? filing.form, filing.date], {
      type: 'filing', assetId: filing.assetId, title: filing.symbol + ' · ' + (filing.title ?? filing.form),
      time: filing.date, source: 'SEC EDGAR', sourceUrl: filing.url
    });
  }
  for (const asset of snapshot?.assets ?? []) {
    if (asset.market !== 'stock' || !Number.isFinite(asset.firstSeen)) continue;
    const time = new Date(asset.firstSeen);
    if (!Number.isFinite(time.getTime())) continue;
    add(['listing', asset.id, asset.firstSeen], {
      type: 'listing', assetId: asset.id, title: asset.symbol + ' · Newly observed in provider feed',
      time: time.toISOString(), source: 'Alpaca', detail: 'Exchange listing date unverified.'
    });
  }
  for (const note of notifications) {
    add(['price', note.id], { type: 'price', assetId: note.asset_id,
      title: note.asset_id + ' reached a saved price target', time: note.created_at, source: 'OndaPulse price alert',
      detail: 'Observed USD price ' + note.observed_price + ' · Target ' + note.direction + ' ' + note.target,
      read: Boolean(note.read_at) });
  }
  return [...events.values()].sort((a, b) => Date.parse(b.time) - Date.parse(a.time) || a.id.localeCompare(b.id));
}

export async function readIntelligence(pool, subject, snapshot, watched) {
  const { rows: notifications } = await pool.query(`
    SELECT id,asset_id,direction,target,observed_price,created_at,read_at
    FROM account_notifications WHERE subject=$1 ORDER BY id DESC LIMIT 100`, [subject]);
  const events = intelligenceEvents(snapshot, watched, notifications).slice(0, 200);
  const { rows: states } = await pool.query(
    'SELECT event_id,is_read,is_saved FROM intelligence_event_state WHERE subject=$1 AND event_id=ANY($2::text[])',
    [subject, events.map(event => event.id)]);
  const byId = new Map(states.map(row => [row.event_id, row]));
  const { rows: saved } = await pool.query(
    `SELECT event_id,is_read,is_saved,saved_event FROM intelligence_event_state
     WHERE subject=$1 AND is_saved AND saved_event IS NOT NULL ORDER BY updated_at DESC LIMIT 100`, [subject]);
  const visible = new Set(events.map(event => event.id));
  for (const item of saved) {
    if (!visible.has(item.event_id)) {
      events.push(item.saved_event);
      byId.set(item.event_id, item);
    }
  }
  events.sort((a, b) => Date.parse(b.time) - Date.parse(a.time) || a.id.localeCompare(b.id));
  return events.map(event => {
    const state = byId.get(event.id);
    return { ...event, read: state?.is_read ?? event.read ?? false, saved: state?.is_saved ?? false };
  });
}
