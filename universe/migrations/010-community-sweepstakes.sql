BEGIN;
-- Extend the existing shared campaign and ticket ledger. Historical rows stay intact.
CREATE TABLE IF NOT EXISTS universe.community_campaign_terms (
 campaign_id uuid PRIMARY KEY REFERENCES universe.reward_sweepstakes_campaigns(id),
 prize_cents integer NOT NULL CHECK(prize_cents BETWEEN 1 AND 2500),
 target integer NOT NULL CHECK(target BETWEEN 1 AND 100000),
 duration_days integer NOT NULL CHECK(duration_days BETWEEN 1 AND 90),
 review_days integer NOT NULL CHECK(review_days BETWEEN 1 AND 30),
 rules_version text NOT NULL, rules_text text NOT NULL, sponsor text NOT NULL, contact text NOT NULL,
 jurisdictions text[] NOT NULL, status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','drawn','empty')),
 next_review timestamptz, cutoff timestamptz, claim_days integer NOT NULL DEFAULT 14 CHECK(claim_days BETWEEN 1 AND 30),
 legal_approved_at timestamptz, owner_approved_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS community_one_active ON universe.community_campaign_terms((status)) WHERE status='active';
-- Proposed mode configuration is reviewable in drafts; engagement cannot activate yet.
CREATE TABLE IF NOT EXISTS universe.community_engagement_drafts (
 campaign_id uuid PRIMARY KEY REFERENCES universe.community_campaign_terms(campaign_id),
 mode text NOT NULL DEFAULT 'basic' CHECK(mode IN ('basic','engagement')),
 x_account_url text, announcement_url text, alternative_method text,
 missions jsonb NOT NULL DEFAULT '{"follow":false,"repost":false,"cheat":false,"abyss":false}'::jsonb
);
CREATE TABLE IF NOT EXISTS universe.community_control (
 singleton boolean PRIMARY KEY CHECK(singleton), paused boolean NOT NULL DEFAULT true,
 reason text NOT NULL DEFAULT 'Pending legal and owner approval'
);
INSERT INTO universe.community_control(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS universe.community_prize_reservations (
 campaign_id uuid PRIMARY KEY REFERENCES universe.community_campaign_terms(campaign_id),
 cents integer NOT NULL CHECK(cents>0), month date NOT NULL, reserved_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL CHECK(status IN ('reserved','awarded','paid','released')), paid_at timestamptz,
 fulfillment_reference text UNIQUE
);
CREATE TABLE IF NOT EXISTS universe.community_entry_attestations (
 campaign_id uuid NOT NULL, account_id uuid NOT NULL, jurisdiction text NOT NULL,
 rules_version text NOT NULL, accepted_at timestamptz NOT NULL DEFAULT now(),
 excluded_at timestamptz, exclusion_reason text,
 PRIMARY KEY(campaign_id,account_id),
 FOREIGN KEY(campaign_id,account_id) REFERENCES universe.reward_sweepstakes_tickets(campaign_id,account_id)
);
CREATE TABLE IF NOT EXISTS universe.community_draw_snapshot (
 campaign_id uuid NOT NULL REFERENCES universe.community_campaign_terms(campaign_id),
 ticket_id uuid NOT NULL UNIQUE REFERENCES universe.reward_sweepstakes_tickets(request_id),
 account_id uuid NOT NULL REFERENCES universe.accounts(id), position integer NOT NULL,
 PRIMARY KEY(campaign_id,position)
);
CREATE TABLE IF NOT EXISTS universe.community_winners (
 campaign_id uuid PRIMARY KEY REFERENCES universe.community_campaign_terms(campaign_id),
 position integer NOT NULL, drawn_at timestamptz NOT NULL DEFAULT now(), claim_deadline timestamptz NOT NULL,
 rules_version text NOT NULL, claimed_at timestamptz,
 FOREIGN KEY(campaign_id,position) REFERENCES universe.community_draw_snapshot(campaign_id,position)
);
CREATE TABLE IF NOT EXISTS universe.community_waitlist (
 account_id uuid PRIMARY KEY REFERENCES universe.accounts(id), created_at timestamptz NOT NULL DEFAULT now(),
 jurisdiction text NOT NULL
);
CREATE TABLE IF NOT EXISTS universe.community_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, action text NOT NULL, actor text NOT NULL,
 campaign_id uuid, detail jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
-- Defense in depth: even an old portal process cannot spend SP for an entry.
CREATE OR REPLACE FUNCTION universe.community_ticket_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.source <> 'free' THEN RAISE EXCEPTION 'Sweepstakes entries cannot be purchased'; END IF;
 IF NOT EXISTS(SELECT 1 FROM universe.community_campaign_terms t WHERE t.campaign_id=NEW.campaign_id AND t.status='active') THEN
  RAISE EXCEPTION 'Legacy campaign entry is closed pending remediation';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS community_ticket_guard ON universe.reward_sweepstakes_tickets;
CREATE TRIGGER community_ticket_guard BEFORE INSERT ON universe.reward_sweepstakes_tickets FOR EACH ROW EXECUTE FUNCTION universe.community_ticket_guard();
-- Public data is deliberately aggregate and includes no identity, wallet or ticket identifier.
CREATE OR REPLACE FUNCTION universe.community_status(subject text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c record; n integer; a uuid; out jsonb;
BEGIN
 SELECT id INTO a FROM universe.accounts WHERE google_subject=subject;
 SELECT c0.id,c0.title,c0.rules_url,c0.starts_at,c0.ends_at,t.* INTO c
 FROM universe.reward_sweepstakes_campaigns c0 JOIN universe.community_campaign_terms t ON t.campaign_id=c0.id
 WHERE t.status='active' ORDER BY c0.starts_at LIMIT 1;
 IF FOUND THEN
  SELECT count(*)::integer INTO n FROM universe.community_entry_attestations WHERE campaign_id=c.id AND excluded_at IS NULL;
  out:=jsonb_build_object('id',c.id,'title',c.title,'prizeCents',c.prize_cents,'target',c.target,'participants',n,
    'startsAt',c.starts_at,'deadline',c.ends_at,'reviewAt',c.next_review,'rulesVersion',c.rules_version,'rulesText',c.rules_text,
    'jurisdictions',c.jurisdictions,'entries',CASE WHEN a IS NULL THEN NULL ELSE (SELECT count(*) FROM universe.community_entry_attestations WHERE campaign_id=c.id AND account_id=a AND excluded_at IS NULL) END,
    'accepting',now()>=c.starts_at AND now()<least(c.ends_at,c.next_review),
    'social',(SELECT jsonb_build_object('account',x_account_url,'announcement',announcement_url,'verification','disabled') FROM universe.community_engagement_drafts WHERE campaign_id=c.id));
 END IF;
 RETURN jsonb_build_object('campaign',out,'paused',(SELECT paused FROM universe.community_control WHERE singleton),
 'waitlist',(SELECT count(*) FROM universe.community_waitlist),
 'waitlisted',CASE WHEN a IS NULL THEN NULL ELSE EXISTS(SELECT 1 FROM universe.community_waitlist WHERE account_id=a) END,
 'history',coalesce((SELECT jsonb_agg(q) FROM (SELECT c0.title,t.prize_cents AS "prizeCents",t.status,w.drawn_at AS "drawnAt",CASE WHEN w.campaign_id IS NOT NULL THEN 'Anonymous winner' ELSE NULL END AS winner FROM universe.community_campaign_terms t JOIN universe.reward_sweepstakes_campaigns c0 ON c0.id=t.campaign_id LEFT JOIN universe.community_winners w ON w.campaign_id=t.campaign_id WHERE t.status IN ('drawn','empty') ORDER BY c0.ends_at DESC LIMIT 20) q),'[]'::jsonb),
 'wins',coalesce((SELECT jsonb_agg(jsonb_build_object('campaignId',w.campaign_id,'claimDeadline',w.claim_deadline,'claimed',w.claimed_at IS NOT NULL)) FROM universe.community_winners w JOIN universe.community_draw_snapshot s ON s.campaign_id=w.campaign_id AND s.position=w.position WHERE s.account_id=a),'[]'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION universe.community_enter(subject text, campaign uuid, request uuid, state text, version text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; c record;
BEGIN
 SELECT t.*,r.starts_at,r.ends_at INTO c FROM universe.community_campaign_terms t JOIN universe.reward_sweepstakes_campaigns r ON r.id=t.campaign_id WHERE t.campaign_id=campaign FOR UPDATE OF t;
 IF NOT FOUND OR c.status<>'active' OR now()<c.starts_at OR now()>=least(c.ends_at,c.next_review) OR version IS DISTINCT FROM c.rules_version OR NOT coalesce(state=ANY(c.jurisdictions),false) THEN RETURN jsonb_build_object('ok',false,'error','Entry closed or eligibility/rules mismatch'); END IF;
 a:=universe.resolve_google(subject,'portal');
 IF EXISTS(SELECT 1 FROM universe.community_entry_attestations WHERE campaign_id=campaign AND account_id=a AND excluded_at IS NULL) THEN RETURN jsonb_build_object('ok',true,'alreadyEntered',true); END IF;
 IF EXISTS(SELECT 1 FROM universe.reward_sweepstakes_tickets WHERE campaign_id=campaign AND account_id=a) THEN RETURN jsonb_build_object('ok',false,'error','Entry requires review'); END IF;
 INSERT INTO universe.reward_sweepstakes_tickets(campaign_id,account_id,request_id,source) VALUES(campaign,a,request,'free');
 INSERT INTO universe.community_entry_attestations(campaign_id,account_id,jurisdiction,rules_version) VALUES(campaign,a,state,version);
 RETURN jsonb_build_object('ok',true);
END $$;
CREATE OR REPLACE FUNCTION universe.community_wait(subject text,state text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; n bigint;
BEGIN
 -- Initial waitlist is interest only; no entry or eligibility promise.
 IF state !~ '^[A-Z]{2}$' THEN RAISE EXCEPTION 'Invalid jurisdiction'; END IF;
 a:=universe.resolve_google(subject,'portal');
 PERFORM pg_advisory_xact_lock(817401);
 INSERT INTO universe.community_waitlist(account_id,jurisdiction) VALUES(a,state) ON CONFLICT DO NOTHING;
 SELECT count(*) INTO n FROM universe.community_waitlist;
 IF n>=50 AND NOT EXISTS(SELECT 1 FROM universe.community_audit WHERE action='waitlist_threshold') THEN
  INSERT INTO universe.community_audit(action,actor,detail) VALUES('waitlist_threshold','scheduler',jsonb_build_object('count',n));
 END IF;
 RETURN jsonb_build_object('ok',true);
END $$;
CREATE OR REPLACE FUNCTION universe.community_claim(subject text,campaign uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE universe.community_winners w SET claimed_at=coalesce(w.claimed_at,now()) FROM universe.community_draw_snapshot s,universe.accounts a
 WHERE w.campaign_id=campaign AND w.campaign_id=s.campaign_id AND w.position=s.position AND s.account_id=a.id AND a.google_subject=subject AND now()<=w.claim_deadline;
 RETURN jsonb_build_object('ok',FOUND);
END $$;
-- Campaign control uses one lock for both budget reservations and lifecycle operations.
CREATE OR REPLACE FUNCTION universe.community_admin(actor text, action text, input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE campaign_key uuid; c record; m date; prize integer; duration integer; review integer; goal integer; states text[]; audit_reason text; desired_mode text;
BEGIN
 PERFORM pg_advisory_xact_lock(817400);
 IF action='status' THEN
 RETURN jsonb_build_object('control',(SELECT to_jsonb(x) FROM universe.community_control x),
 'campaigns',coalesce((SELECT jsonb_agg(q) FROM (SELECT r.id,r.title,r.starts_at,r.ends_at,t.prize_cents,t.target,t.status,t.rules_version,t.rules_text,t.sponsor,t.contact,t.jurisdictions,t.next_review,t.cutoff,t.legal_approved_at,t.owner_approved_at FROM universe.community_campaign_terms t JOIN universe.reward_sweepstakes_campaigns r ON r.id=t.campaign_id ORDER BY r.starts_at DESC LIMIT 30) q),'[]'::jsonb),
 'budget',jsonb_build_object('monthlyCeiling',2500,'annualCeiling',30000,'monthUsed',(SELECT coalesce(sum(cents),0) FROM universe.community_prize_reservations WHERE month=date_trunc('month',now() AT TIME ZONE 'UTC')::date AND status<>'released'),'yearUsed',(SELECT coalesce(sum(cents),0) FROM universe.community_prize_reservations WHERE extract(year FROM month)=extract(year FROM now() AT TIME ZONE 'UTC') AND status<>'released')),
 'fulfillment',coalesce((SELECT jsonb_agg(q) FROM (SELECT p.campaign_id,p.status,p.cents,p.month,w.drawn_at,w.claim_deadline,w.claimed_at FROM universe.community_prize_reservations p LEFT JOIN universe.community_winners w USING(campaign_id) ORDER BY p.reserved_at DESC LIMIT 30) q),'[]'::jsonb),
 'engagementDrafts',coalesce((SELECT jsonb_agg(d) FROM universe.community_engagement_drafts d),'[]'::jsonb),
 'waitlist',(SELECT count(*) FROM universe.community_waitlist),
 'participants',(SELECT count(DISTINCT account_id) FROM universe.community_entry_attestations WHERE excluded_at IS NULL),
 'legacy',jsonb_build_object('paidTickets',(SELECT count(*) FROM universe.reward_sweepstakes_tickets WHERE source='earned_sp'),'legacyCampaigns',(SELECT count(*) FROM universe.reward_sweepstakes_campaigns r WHERE NOT EXISTS (SELECT 1 FROM universe.community_campaign_terms t WHERE t.campaign_id=r.id))),
 'participantReview',coalesce((SELECT jsonb_agg(q) FROM (SELECT a.campaign_id,a.account_id,a.jurisdiction,a.accepted_at,a.excluded_at,a.exclusion_reason FROM universe.community_entry_attestations a JOIN universe.community_campaign_terms t USING(campaign_id) WHERE t.status='active' ORDER BY a.accepted_at DESC LIMIT 200) q),'[]'::jsonb),
 'audit',coalesce((SELECT jsonb_agg(q) FROM (SELECT l.action,l.campaign_id,l.detail,l.created_at FROM universe.community_audit l ORDER BY l.id DESC LIMIT 40) q),'[]'::jsonb));
 END IF;
 IF action IN ('pause','resume') THEN
  audit_reason:=left(coalesce(input->>'reason',''),500);
  IF length(audit_reason)<3 THEN RAISE EXCEPTION 'Reason required'; END IF;
  UPDATE universe.community_control SET paused=action='pause',reason=audit_reason WHERE singleton;
 ELSIF action='draft' THEN
  campaign_key:=gen_random_uuid(); prize:=(input->>'prizeCents')::integer; duration:=(input->>'durationDays')::integer; review:=(input->>'reviewDays')::integer; goal:=(input->>'target')::integer;
  SELECT array_agg(value) INTO states FROM jsonb_array_elements_text(input->'jurisdictions');
  IF prize IS NULL OR duration IS NULL OR review IS NULL OR goal IS NULL OR states IS NULL OR NOT (states <@ ARRAY['VA']::text[]) OR length(coalesce(input->>'title','')) NOT BETWEEN 1 AND 120 OR length(coalesce(input->>'rulesVersion','')) NOT BETWEEN 1 AND 80 OR length(coalesce(input->>'rulesText','')) NOT BETWEEN 100 AND 16000 OR length(coalesce(input->>'sponsor','')) NOT BETWEEN 1 AND 200 OR length(coalesce(input->>'contact','')) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Incomplete campaign or unapproved jurisdiction'; END IF;
  desired_mode:=coalesce(input->>'mode','basic');
  IF desired_mode NOT IN ('basic','engagement') OR (coalesce(input->>'xAccount','')<>'' AND input->>'xAccount' !~ '^https://x[.]com/[A-Za-z0-9_]{1,15}/?$') OR (coalesce(input->>'announcement','')<>'' AND input->>'announcement' !~ '^https://x[.]com/[A-Za-z0-9_]{1,15}/status/[0-9]+/?$') OR length(coalesce(input->>'alternativeMethod',''))>2000 THEN RAISE EXCEPTION 'Invalid engagement draft'; END IF;
  INSERT INTO universe.reward_sweepstakes_campaigns(id,title,rules_url,starts_at,ends_at,earned_sp_cost,approved) VALUES(campaign_key,input->>'title','https://www.sheethole.net/sweepstakes.html',now(),now()+make_interval(days=>duration),1000,false);
  INSERT INTO universe.community_campaign_terms(campaign_id,prize_cents,target,duration_days,review_days,rules_version,rules_text,sponsor,contact,jurisdictions) VALUES(campaign_key,prize,goal,duration,review,input->>'rulesVersion',input->>'rulesText',input->>'sponsor',input->>'contact',states);
  INSERT INTO universe.community_engagement_drafts(campaign_id,mode,x_account_url,announcement_url,alternative_method)
   VALUES(campaign_key,desired_mode,nullif(input->>'xAccount',''),nullif(input->>'announcement',''),nullif(input->>'alternativeMethod',''));
 ELSIF action='activate'  THEN
  campaign_key:=(input->>'campaignId')::uuid;
  SELECT * INTO c FROM universe.community_campaign_terms WHERE campaign_id=campaign_key FOR UPDATE;
  IF NOT FOUND OR c.status<>'draft' OR EXISTS(SELECT 1 FROM universe.community_engagement_drafts d WHERE d.campaign_id=campaign_key AND d.mode<>'basic') OR input->>'confirmation' IS DISTINCT FROM 'APPROVE RULES AND RESERVE PRIZE' OR (SELECT paused FROM universe.community_control WHERE singleton) OR EXISTS(SELECT 1 FROM universe.community_campaign_terms WHERE status='active') OR EXISTS(SELECT 1 FROM universe.community_prize_reservations WHERE status='awarded') OR EXISTS(SELECT 1 FROM universe.reward_sweepstakes_campaigns r WHERE r.approved AND r.starts_at<=now() AND r.ends_at>now() AND NOT EXISTS(SELECT 1 FROM universe.community_campaign_terms t WHERE t.campaign_id=r.id)) THEN RAISE EXCEPTION 'Activation blocked'; END IF;
  m:=date_trunc('month',now() AT TIME ZONE 'UTC')::date;
  IF c.prize_cents+(SELECT coalesce(sum(cents),0) FROM universe.community_prize_reservations WHERE (month=m OR date_trunc('month',paid_at AT TIME ZONE 'UTC')::date=m) AND status<>'released')>2500 OR c.prize_cents+(SELECT coalesce(sum(cents),0) FROM universe.community_prize_reservations WHERE (extract(year FROM month)=extract(year FROM m) OR extract(year FROM paid_at AT TIME ZONE 'UTC')=extract(year FROM m)) AND status<>'released')>30000 THEN
   UPDATE universe.community_control SET paused=true,reason='Prize budget exhausted' WHERE singleton;
   RETURN jsonb_build_object('ok',false,'error','Prize budget exhausted');
  END IF;
  INSERT INTO universe.community_prize_reservations(campaign_id,cents,month,status) VALUES(campaign_key,c.prize_cents,m,'reserved');
  UPDATE universe.reward_sweepstakes_campaigns SET starts_at=now(),ends_at=now()+make_interval(days=>c.duration_days),approved=true WHERE reward_sweepstakes_campaigns.id=campaign_key;
  UPDATE universe.community_campaign_terms SET status='active',next_review=now()+make_interval(days=>least(c.duration_days,c.review_days)),legal_approved_at=now(),owner_approved_at=now() WHERE campaign_id=campaign_key;
 ELSIF action='exclude' THEN
  campaign_key:=(input->>'campaignId')::uuid;audit_reason:=left(coalesce(input->>'reason',''),500);
  IF length(audit_reason)<5 OR NOT EXISTS(SELECT 1 FROM universe.community_campaign_terms t JOIN universe.reward_sweepstakes_campaigns r ON r.id=t.campaign_id WHERE t.campaign_id=campaign_key AND t.status='active' AND now()<least(t.next_review,r.ends_at) FOR UPDATE OF t) THEN RAISE EXCEPTION 'Review closed or reason missing'; END IF;
  UPDATE universe.community_entry_attestations SET excluded_at=now(),exclusion_reason=audit_reason WHERE campaign_id=campaign_key AND account_id=(input->>'accountId')::uuid AND excluded_at IS NULL;
 ELSIF action='fulfill' THEN
  campaign_key:=(input->>'campaignId')::uuid;audit_reason:=left(coalesce(input->>'reference',''),200);
  IF input->>'confirmation' IS DISTINCT FROM 'RECORD EXTERNAL PAYMENT' OR length(audit_reason)<5 OR NOT EXISTS(SELECT 1 FROM universe.community_winners WHERE campaign_id=campaign_key AND claimed_at IS NOT NULL) THEN RAISE EXCEPTION 'Fulfillment review required'; END IF;
  UPDATE universe.community_prize_reservations SET status='paid',paid_at=now(),fulfillment_reference=audit_reason WHERE campaign_id=campaign_key AND status='awarded';
  IF NOT FOUND THEN RAISE EXCEPTION 'Already recorded or not awarded'; END IF;
 ELSE RAISE EXCEPTION 'Unsupported action'; END IF;
 INSERT INTO universe.community_audit(actor,action,campaign_id,detail) VALUES(actor,action,campaign_key,jsonb_build_object('reason',audit_reason));
 RETURN jsonb_build_object('ok',true,'campaignId',campaign_key);
END $$;
CREATE OR REPLACE FUNCTION universe.community_tick() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c record; n integer; rnd bigint; pos integer; closing_at timestamptz;
BEGIN
 PERFORM pg_advisory_xact_lock(817400);
 SELECT t.*,r.ends_at INTO c FROM universe.community_campaign_terms t JOIN universe.reward_sweepstakes_campaigns r ON r.id=t.campaign_id WHERE t.status='active' FOR UPDATE OF t;
 IF NOT FOUND OR now()<least(c.next_review,c.ends_at) THEN RETURN jsonb_build_object('status','idle'); END IF;
 closing_at:=CASE WHEN now()>=c.ends_at THEN c.ends_at ELSE c.next_review END;
 SELECT count(*)::integer INTO n FROM universe.community_entry_attestations WHERE campaign_id=c.campaign_id AND excluded_at IS NULL AND accepted_at<closing_at;
 IF n<c.target AND closing_at<c.ends_at THEN
  UPDATE universe.community_campaign_terms SET next_review=least(c.ends_at,c.next_review+make_interval(days=>c.review_days)) WHERE campaign_id=c.campaign_id;
  INSERT INTO universe.community_audit(action,actor,campaign_id,detail) VALUES('rollover','scheduler',c.campaign_id,jsonb_build_object('participants',n,'deadline',c.ends_at));
  RETURN jsonb_build_object('status','rollover');
 END IF;
 INSERT INTO universe.community_draw_snapshot(campaign_id,ticket_id,account_id,position)
 SELECT c.campaign_id,t.request_id,t.account_id,row_number() OVER(ORDER BY t.request_id)::integer FROM universe.reward_sweepstakes_tickets t JOIN universe.community_entry_attestations a USING(campaign_id,account_id) WHERE t.campaign_id=c.campaign_id AND a.excluded_at IS NULL AND a.accepted_at<closing_at;
 IF n>0 THEN
  -- Rejection sampling over 32 uniformly random UUID bits avoids modulo bias.
  LOOP rnd:=('x'||substr(replace(gen_random_uuid()::text,'-',''),1,8))::bit(32)::bigint; EXIT WHEN rnd<4294967296-(4294967296%n); END LOOP;
  pos:=(rnd%n)::integer+1;
  INSERT INTO universe.community_winners(campaign_id,position,claim_deadline,rules_version) VALUES(c.campaign_id,pos,now()+make_interval(days=>c.claim_days),c.rules_version);
  UPDATE universe.community_prize_reservations SET status='awarded' WHERE campaign_id=c.campaign_id;
 ELSE UPDATE universe.community_prize_reservations SET status='released' WHERE campaign_id=c.campaign_id; END IF;
 UPDATE universe.community_campaign_terms SET status=CASE WHEN n>0 THEN 'drawn' ELSE 'empty' END,cutoff=closing_at WHERE campaign_id=c.campaign_id;
 IF n<c.target THEN UPDATE universe.community_control SET paused=true,reason='Participation target not reached' WHERE singleton; END IF;
 INSERT INTO universe.community_audit(action,actor,campaign_id,detail) VALUES('draw','scheduler',c.campaign_id,jsonb_build_object('eligibleEntries',n,'cutoff',closing_at));
 RETURN jsonb_build_object('status',CASE WHEN n>0 THEN 'drawn' ELSE 'empty' END);
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA universe FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA universe FROM PUBLIC;
REVOKE ALL ON FUNCTION universe.community_status(text),universe.community_enter(text,uuid,uuid,text,text),universe.community_wait(text,text),universe.community_claim(text,uuid),universe.community_admin(text,text,jsonb),universe.community_tick(),universe.community_ticket_guard() FROM PUBLIC;
CREATE OR REPLACE FUNCTION universe.portal_rewards(subject text, action text, selection text, request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE target uuid; balance bigint; earned bigint; cost integer; enabled boolean; access uuid; expires timestamptz; campaign universe.reward_sweepstakes_campaigns%ROWTYPE; ticket universe.reward_sweepstakes_tickets%ROWTYPE; banks jsonb; result jsonb;
BEGIN
 IF subject IS NULL OR length(subject) NOT BETWEEN 1 AND 255 OR action NOT IN ('status','cheat','alpha','ticket','free_ticket') THEN RAISE EXCEPTION 'Invalid reward'; END IF;
 IF action IN ('ticket','free_ticket') THEN RETURN jsonb_build_object('ok',false,'error','Use the free community giveaway'); END IF;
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
 IF action IN ('ticket','free_ticket') THEN RETURN jsonb_build_object('ok',false,'error','Use the free community giveaway'); END IF;
 SELECT coalesce(jsonb_agg(bank_key),'[]'::jsonb) INTO banks FROM universe.cheat_bank_unlocks WHERE account_id=target;
 SELECT points,active INTO cost,enabled FROM universe.prices WHERE feature='timed_exam';
 SELECT max(expires_at) INTO expires FROM universe.alpha_access WHERE account_id=target AND expires_at>now();
 SELECT * INTO campaign FROM universe.reward_sweepstakes_campaigns WHERE approved AND starts_at<=now() AND ends_at>now() ORDER BY ends_at LIMIT 1;
 RETURN jsonb_build_object('balance',balance,'earned',earned,'bankCost',coalesce(cost,3000),'bankEnabled',coalesce(enabled,false),'unlockedBanks',banks,
 'alphaExpiresAt',expires,'alphaCost',coalesce((SELECT points FROM universe.prices WHERE feature='alpha_discovery'),30),'alphaEnabled',coalesce((SELECT active FROM universe.prices WHERE feature='alpha_discovery'),false),
 'campaign',CASE WHEN campaign.id IS NULL THEN NULL ELSE jsonb_build_object('id',campaign.id,'title',campaign.title,'rulesUrl',campaign.rules_url,'cost',1000,'entered',EXISTS(SELECT 1 FROM universe.reward_sweepstakes_tickets WHERE campaign_id=campaign.id AND account_id=target)) END);
END $$;

COMMIT;
