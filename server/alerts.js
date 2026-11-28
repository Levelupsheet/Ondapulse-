import { assetId } from './workspace.js';

export async function saveAlert(pool, subject, payload) {
  const { id, direction, target } = payload ?? {};
  if (!assetId(id) || !['above', 'below'].includes(direction) || !Number.isFinite(target) || target <= 0 || target > 1e12) return 400;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(818208,hashtext($1))', [subject]);
    const limit = await client.query(
      `SELECT CASE WHEN EXISTS(SELECT 1 FROM account_memberships WHERE subject=$1 AND expires_at>now())
        THEN 100 ELSE 10 END AS capacity,
        (SELECT count(*)::integer FROM account_price_alerts WHERE subject=$1 AND asset_id<>$2) AS used`, [subject,id]);
    if (limit.rows[0].used >= limit.rows[0].capacity) {
      await client.query('ROLLBACK');
      return 409;
    }
    await client.query(
      `INSERT INTO account_price_alerts(subject,asset_id,direction,target) VALUES($1,$2,$3,$4)
       ON CONFLICT(subject,asset_id) DO UPDATE SET direction=excluded.direction,target=excluded.target,
       was_met=false,last_notified_at=NULL
       WHERE (account_price_alerts.direction,account_price_alerts.target) IS DISTINCT FROM (excluded.direction,excluded.target)`,
      [subject,id,direction,target]);
    await client.query('COMMIT');
    return 200;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function evaluatePriceAlerts(client, observations) {
  await client.query(`
    WITH quotes AS (
      SELECT * FROM jsonb_to_recordset($1::jsonb) AS quote(id text,price double precision)
    ), crossings AS (
      SELECT a.subject,a.asset_id,a.direction,a.target,q.price,
        CASE a.direction WHEN 'above' THEN q.price>=a.target ELSE q.price<=a.target END AS met,
        a.was_met,a.last_notified_at
      FROM account_price_alerts a JOIN quotes q ON a.asset_id=q.id
      FOR UPDATE OF a
    ), updated AS (
      UPDATE account_price_alerts a SET was_met=c.met,
      last_notified_at=CASE WHEN c.met AND NOT c.was_met AND
        (c.last_notified_at IS NULL OR c.last_notified_at<=now()-interval '1 hour') THEN now() ELSE c.last_notified_at END
      FROM crossings c WHERE a.subject=c.subject AND a.asset_id=c.asset_id
      RETURNING a.subject,a.asset_id,a.direction,a.target,c.price,
        (a.last_notified_at IS DISTINCT FROM c.last_notified_at) AS notify
    )
    INSERT INTO account_notifications(subject,asset_id,direction,target,observed_price)
    SELECT subject,asset_id,direction,target,price FROM updated WHERE notify`,
    [JSON.stringify([...new Map(observations.map(quote => [quote.id, quote])).values()])]);
}
