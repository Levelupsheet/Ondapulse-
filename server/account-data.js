export async function exportAccountData(pool, subject) {
  const { rows } = await pool.query(`
    SELECT
      COALESCE((SELECT payload FROM user_workspaces WHERE subject=$1),'{}'::jsonb) AS workspace,
      COALESCE((SELECT holdings FROM account_portfolios WHERE subject=$1),'[]'::jsonb) AS holdings,
      COALESCE((SELECT jsonb_agg(entry ORDER BY entry->>'date',created_at,request_id)
        FROM investment_transactions WHERE subject=$1),'[]'::jsonb) AS investments,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('asset_id',asset_id,'direction',direction,'target',target::text) ORDER BY asset_id)
        FROM account_price_alerts WHERE subject=$1),'[]'::jsonb) AS alerts,
      COALESCE((SELECT jsonb_agg(to_jsonb(n) - 'subject' ORDER BY n.id)
        FROM account_notifications n WHERE subject=$1),'[]'::jsonb) AS notifications,
      COALESCE((SELECT jsonb_agg(to_jsonb(c) - 'subject' ORDER BY c.corrected_at)
        FROM investment_corrections c WHERE subject=$1),'[]'::jsonb) AS investment_corrections,
      COALESCE((SELECT jsonb_agg(lesson_id ORDER BY lesson_id)
        FROM academy_progress WHERE subject=$1),'[]'::jsonb) AS academy_progress,
      (SELECT jsonb_build_object('plan',plan,'expires_at',expires_at)
        FROM account_memberships WHERE subject=$1) AS membership`, [subject]);
  return { version: 1, exportedAt: new Date().toISOString(), ...rows[0] };
}
