export async function updateStockCatalog(client, universe) {
  const records = JSON.stringify(universe.filter(asset => asset.providerId).map(asset => ({
    provider_id: asset.providerId, symbol: asset.symbol, exchange: asset.exchange, details: asset
  })));
  await client.query(`
    WITH incoming AS (
      SELECT * FROM jsonb_to_recordset($1::jsonb) AS item(provider_id text,symbol text,exchange text,details jsonb)
    )
    INSERT INTO stock_catalog_events(provider_id,kind,before_value,after_value)
    SELECT old.provider_id,event.kind,event.before_value,event.after_value
    FROM stock_catalog old JOIN incoming next USING(provider_id)
    CROSS JOIN LATERAL (VALUES
      ('symbol_change',old.symbol,next.symbol),
      ('exchange_change',old.exchange,next.exchange),
      ('feed_return',old.active_in_feed::text,'true')
    ) AS event(kind,before_value,after_value)
    WHERE event.before_value IS DISTINCT FROM event.after_value ON CONFLICT DO NOTHING`, [records]);
  if (records !== '[]') {
    await client.query(`
      WITH exits AS (
        UPDATE stock_catalog SET active_in_feed=false
        WHERE active_in_feed AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements($1::jsonb) item
          WHERE item->>'provider_id'=stock_catalog.provider_id)
        RETURNING provider_id
      )
      INSERT INTO stock_catalog_events(provider_id,kind,before_value,after_value)
      SELECT provider_id,'feed_exit','true','false' FROM exits ON CONFLICT DO NOTHING`, [records]);
  }
  await client.query(`
    INSERT INTO stock_catalog(provider_id,symbol,exchange,details)
    SELECT * FROM jsonb_to_recordset($1::jsonb) AS item(provider_id text,symbol text,exchange text,details jsonb)
    ON CONFLICT(provider_id) DO UPDATE SET symbol=excluded.symbol,exchange=excluded.exchange,
      details=excluded.details,last_observed_at=now(),active_in_feed=true`, [records]);
}
