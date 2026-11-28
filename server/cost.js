const utcMonth = "date_trunc('month',now() AT TIME ZONE 'UTC')::date";
const thresholds = [50, 75, 90, 100];

function usdMicros(value, ceiling) {
  if (!/^\d{1,3}(\.\d{1,6})?$/.test(String(value))) throw new Error('Invalid operating budget configuration.');
  const micros = Math.round(Number(value) * 1_000_000);
  if (micros > ceiling) throw new Error('Operating budget exceeds the approved ceiling.');
  return micros;
}

export function costPolicy(env = process.env) {
  const limit = usdMicros(env.ONDAPULSE_MONTHLY_BUDGET_USD ?? '100', 100_000_000);
  const fixed = usdMicros(env.ONDAPULSE_FIXED_MONTHLY_COST_USD || '0', limit);
  const requestLimit = Number(env.ONDAPULSE_OPENAI_MONTHLY_REQUESTS ?? 500);
  if (!Number.isSafeInteger(requestLimit) || requestLimit < 0 || requestLimit > 10000) throw new Error('Invalid OpenAI monthly request limit.');
  return { limit, fixed, requestLimit, fixedConfigured: Boolean(env.ONDAPULSE_FIXED_MONTHLY_COST_USD) };
}

export async function reserveProvider(client, { provider, amount, providerLimit, requestLimit, policy }) {
  if (amount > 0 && !policy.fixedConfigured) return false;
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock(818230)');
    const { rows: [current] } = await client.query(`
      SELECT COALESCE((SELECT sum(reserved_microusd) FROM provider_monthly_usage
        WHERE month=${utcMonth} AND provider<>'openai'),0) AS other,
      COALESCE((SELECT reserved_microusd FROM research_budget WHERE month=${utcMonth}),0) AS ai,
      COALESCE((SELECT reserved_microusd FROM provider_monthly_usage WHERE month=${utcMonth} AND provider=$1),0) AS own,
      COALESCE((SELECT requests FROM provider_monthly_usage WHERE month=${utcMonth} AND provider=$1),0) AS requests`, [provider]);
    const used = policy.fixed + Number(current.ai) + Number(current.other);
    const own = provider === 'openai' ? Number(current.ai) : Number(current.own);
    const allowed = used + amount <= policy.limit && own + amount <= providerLimit && current.requests < requestLimit;
    if (allowed) {
      await client.query(`INSERT INTO provider_monthly_usage VALUES(${utcMonth},$1,1,$2)
        ON CONFLICT(month,provider) DO UPDATE SET requests=provider_monthly_usage.requests+1,
        reserved_microusd=provider_monthly_usage.reserved_microusd+excluded.reserved_microusd`, [provider,amount]);
      if (provider === 'openai') {
        await client.query(`INSERT INTO research_budget VALUES(${utcMonth},$1)
          ON CONFLICT(month) DO UPDATE SET reserved_microusd=research_budget.reserved_microusd+excluded.reserved_microusd`, [amount]);
      }
    }
    const committed = used + (allowed ? amount : 0);
    const reached = policy.limit > 0 ? thresholds.filter(value => committed * 100 >= value * policy.limit) : [100];
    await client.query(`INSERT INTO operating_budget_notices(month,threshold)
      SELECT ${utcMonth},unnest($1::int[]) ON CONFLICT DO NOTHING`, [reached]);
    await client.query('COMMIT');
    return allowed;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

export async function costStatus(pool, policy) {
  const { rows: [data] } = await pool.query(`
    SELECT COALESCE((SELECT jsonb_agg(to_jsonb(u)-'month' ORDER BY u.provider)
      FROM provider_monthly_usage u WHERE month=${utcMonth}),'[]'::jsonb) AS providers,
    COALESCE((SELECT jsonb_agg(threshold ORDER BY threshold)
      FROM operating_budget_notices WHERE month=${utcMonth}),'[]'::jsonb) AS notices,
    COALESCE((SELECT reserved_microusd FROM research_budget WHERE month=${utcMonth}),0)::text AS ai,
    (extract(day from now() AT TIME ZONE 'UTC'))::int AS days_elapsed,
    (extract(day from (date_trunc('month',now() AT TIME ZONE 'UTC') + interval '1 month - 1 day')))::int AS days_in_month`);
  const variable = Number(data.ai) + data.providers.filter(item => item.provider !== 'openai')
    .reduce((sum, item) => sum + Number(item.reserved_microusd), 0);
  return { ...policy, providers: data.providers, notices: data.notices,
    reserved: policy.fixed + variable,
    forecast: policy.fixedConfigured ? policy.fixed + Math.round(variable * data.days_in_month / data.days_elapsed) : null };
}
