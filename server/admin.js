import { costPolicy, costStatus } from './cost.js';

export function isAdminEmail(email, env = process.env) {
  return typeof email === 'string' && Boolean(email.trim()) &&
    (env.ONDAPULSE_ADMIN_EMAILS ?? '').split(',').some(item => item.trim().toLowerCase() === email.trim().toLowerCase());
}

export async function adminStatus(pool) {
  const { rows } = await pool.query(`
    SELECT
      (SELECT count(DISTINCT subject)::integer FROM account_sessions WHERE expires_at>now()) AS signed_in_accounts,
      (SELECT count(*)::integer FROM account_memberships WHERE expires_at>now()) AS active_paid_memberships,
      (SELECT count(*)::integer FROM research_briefs) AS cached_briefs,
      COALESCE((SELECT reserved_microusd FROM research_budget
        WHERE month=date_trunc('month',now() AT TIME ZONE 'UTC')::date),0)::text AS reserved_microusd,
      COALESCE((SELECT jsonb_agg(j ORDER BY kind) FROM market_job_health j),'[]'::jsonb) AS jobs,
      (SELECT jsonb_build_object('generated_at',generated_at,'sources',payload->'sources',
        'assets',jsonb_array_length(payload->'assets')) FROM market_snapshots WHERE kind='full') AS market`);
  return { ...rows[0], costs: await costStatus(pool, costPolicy()) };
}
