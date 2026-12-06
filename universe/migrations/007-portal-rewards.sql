BEGIN;
-- Campaigns remain disabled until an operator has approved the official rules and free entry process.
CREATE TABLE IF NOT EXISTS universe.reward_sweepstakes_campaigns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL,
 rules_url text NOT NULL CHECK(rules_url LIKE 'https://%'),
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL CHECK(ends_at>starts_at),
 earned_sp_cost integer NOT NULL CHECK(earned_sp_cost>0),
 approved boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS universe.reward_sweepstakes_tickets (
 campaign_id uuid NOT NULL REFERENCES universe.reward_sweepstakes_campaigns(id),
 account_id uuid NOT NULL REFERENCES universe.accounts(id), request_id uuid NOT NULL UNIQUE,
 source text NOT NULL CHECK(source IN ('free','earned_sp')), created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(campaign_id,account_id)
);
CREATE OR REPLACE FUNCTION universe.portal_rewards(subject text, action text, selection text, request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE target uuid; balance bigint; earned bigint; cost integer; enabled boolean; access uuid; expires timestamptz; campaign universe.reward_sweepstakes_campaigns%ROWTYPE; ticket universe.reward_sweepstakes_tickets%ROWTYPE; banks jsonb; result jsonb;
BEGIN
 IF subject IS NULL OR length(subject) NOT BETWEEN 1 AND 255 OR action NOT IN ('status','cheat','alpha','ticket','free_ticket') THEN RAISE EXCEPTION 'Invalid reward'; END IF;
 IF action='cheat' THEN RETURN universe.cheat_full_test_access(subject,selection,true); END IF;
 SELECT id INTO target FROM universe.accounts WHERE google_subject=subject;
 IF action<>'status' THEN
  IF request IS NULL THEN RAISE EXCEPTION 'Request ID required'; END IF;
  target:=universe.resolve_google(subject,'portal');
  PERFORM 1 FROM universe.accounts WHERE id=target FOR UPDATE;
 END IF;
 SELECT coalesce(sum(delta),0)::bigint,coalesce(sum(delta) FILTER(WHERE bucket='earned'),0)::bigint INTO balance,earned FROM universe.points_entries WHERE account_id=target;
 IF action='alpha' THEN
  SELECT points,active INTO cost,enabled FROM universe.prices WHERE feature='alpha_discovery';
  IF NOT coalesce(enabled,false) THEN RETURN jsonb_build_object('ok',false,'error','Research pass unavailable'); END IF;
  SELECT id INTO access FROM universe.alpha_access WHERE account_id=target AND expires_at>now() LIMIT 1;
  IF access IS NULL AND balance<cost THEN RETURN jsonb_build_object('ok',false,'error','Not enough SP'); END IF;
  access:=universe.unlock_alpha(target,request);
  SELECT expires_at INTO expires FROM universe.alpha_access WHERE id=access;
  RETURN jsonb_build_object('ok',true,'expiresAt',expires);
 END IF;
 IF action IN ('ticket','free_ticket') THEN
  SELECT * INTO campaign FROM universe.reward_sweepstakes_campaigns WHERE id::text=selection AND approved AND starts_at<=now() AND ends_at>now() FOR SHARE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','No approved active campaign'); END IF;
  SELECT * INTO ticket FROM universe.reward_sweepstakes_tickets WHERE campaign_id=campaign.id AND account_id=target;
  IF FOUND THEN RETURN jsonb_build_object('ok',true,'alreadyEntered',true,'ticket',ticket.request_id); END IF;
  IF action='ticket' AND earned<campaign.earned_sp_cost THEN RETURN jsonb_build_object('ok',false,'error','Not enough earned SP; free entry is available'); END IF;
  IF action='ticket' THEN PERFORM universe.post_points(target,'earned',-campaign.earned_sp_cost,'universe','sweepstakes_ticket',request::text); END IF;
  INSERT INTO universe.reward_sweepstakes_tickets(campaign_id,account_id,request_id,source) VALUES(campaign.id,target,request,CASE WHEN action='ticket' THEN 'earned_sp' ELSE 'free' END);
  RETURN jsonb_build_object('ok',true,'ticket',request);
 END IF;
 SELECT coalesce(jsonb_agg(bank_key),'[]'::jsonb) INTO banks FROM universe.cheat_bank_unlocks WHERE account_id=target;
 SELECT points,active INTO cost,enabled FROM universe.prices WHERE feature='timed_exam';
 SELECT max(expires_at) INTO expires FROM universe.alpha_access WHERE account_id=target AND expires_at>now();
 SELECT * INTO campaign FROM universe.reward_sweepstakes_campaigns WHERE approved AND starts_at<=now() AND ends_at>now() ORDER BY ends_at LIMIT 1;
 RETURN jsonb_build_object('balance',balance,'earned',earned,'bankCost',coalesce(cost,20),'bankEnabled',coalesce(enabled,false),'unlockedBanks',banks,
 'alphaExpiresAt',expires,'alphaCost',coalesce((SELECT points FROM universe.prices WHERE feature='alpha_discovery'),30),'alphaEnabled',coalesce((SELECT active FROM universe.prices WHERE feature='alpha_discovery'),false),
 'campaign',CASE WHEN campaign.id IS NULL THEN NULL ELSE jsonb_build_object('id',campaign.id,'title',campaign.title,'rulesUrl',campaign.rules_url,'cost',campaign.earned_sp_cost,'entered',EXISTS(SELECT 1 FROM universe.reward_sweepstakes_tickets WHERE campaign_id=campaign.id AND account_id=target)) END);
END $$;
REVOKE ALL ON FUNCTION universe.portal_rewards(text,text,text,uuid) FROM PUBLIC;
REVOKE ALL ON TABLE universe.reward_sweepstakes_campaigns,universe.reward_sweepstakes_tickets FROM PUBLIC;
COMMIT;
