BEGIN;
-- Additive extension: never rewrite historic tickets, terms, snapshots or winners.
CREATE TABLE IF NOT EXISTS universe.community_profiles (
 account_id uuid PRIMARY KEY REFERENCES universe.accounts(id), country text NOT NULL CHECK(country='US'),
 jurisdiction text NOT NULL CHECK(jurisdiction='VA'), adult_confirmed_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), anonymous_directory boolean NOT NULL DEFAULT false,
 email_notices boolean NOT NULL DEFAULT true, sms_consent boolean NOT NULL DEFAULT false,
 sms_consent_at timestamptz, sms_consent_version text, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS universe.community_rules_acceptances (
 account_id uuid NOT NULL REFERENCES universe.accounts(id), fingerprint text NOT NULL,
 rules_version text NOT NULL, privacy_version text NOT NULL, campaign_id uuid NOT NULL REFERENCES universe.community_campaign_terms(campaign_id),
 jurisdiction text NOT NULL, accepted_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,fingerprint,jurisdiction)
);
CREATE TABLE IF NOT EXISTS universe.community_prize_details (
 campaign_id uuid PRIMARY KEY REFERENCES universe.community_campaign_terms(campaign_id),
 category text NOT NULL CHECK(category IN ('cash','gift_card','digital','merchandise','gaming_accessory','electronics','sponsor_product','crypto')),
 title text NOT NULL, description text NOT NULL, image_url text, currency text NOT NULL DEFAULT 'USD' CHECK(currency='USD'),
 quantity integer NOT NULL DEFAULT 1 CHECK(quantity=1), fulfillment_method text NOT NULL,
 shipping_required boolean NOT NULL DEFAULT false, geographic_restrictions text NOT NULL DEFAULT 'Virginia, United States',
 shipping_cents integer NOT NULL DEFAULT 0 CHECK(shipping_cents>=0), email_cents integer NOT NULL DEFAULT 0 CHECK(email_cents>=0),
 sms_cents integer NOT NULL DEFAULT 0 CHECK(sms_cents>=0), processing_cents integer NOT NULL DEFAULT 0 CHECK(processing_cents>=0), other_cents integer NOT NULL DEFAULT 0 CHECK(other_cents>=0)
);
CREATE TABLE IF NOT EXISTS universe.community_claim_details (
 campaign_id uuid PRIMARY KEY REFERENCES universe.community_winners(campaign_id),
 account_id uuid NOT NULL REFERENCES universe.accounts(id),
 state text NOT NULL DEFAULT 'submitted' CHECK(state IN ('submitted','approved','shipped','fulfilled','expired')),
 shipping_ciphertext text, submitted_at timestamptz NOT NULL DEFAULT now(), approved_at timestamptz,
 carrier text, tracking text, shipped_at timestamptz, estimated_delivery date, fulfilled_at timestamptz, shipping_deleted_at timestamptz
);
CREATE TABLE IF NOT EXISTS universe.community_notices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES universe.accounts(id),
 campaign_id uuid NOT NULL REFERENCES universe.community_campaign_terms(campaign_id),
 kind text NOT NULL CHECK(kind IN ('entry','winner','claim','deadline','fulfilled')),
 created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz,
 email_state text NOT NULL DEFAULT 'disabled' CHECK(email_state IN ('disabled','pending','sent','failed')),
 UNIQUE(account_id,campaign_id,kind)
);
CREATE INDEX IF NOT EXISTS community_notices_account_idx ON universe.community_notices(account_id,created_at DESC);
CREATE OR REPLACE FUNCTION universe.community_rules_fingerprint(campaign uuid) RETURNS text
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT encode(sha256(convert_to(jsonb_build_object('version',t.rules_version,'text',t.rules_text,'sponsor',t.sponsor,'contact',t.contact,'states',t.jurisdictions,'prize',t.prize_cents,'target',t.target,'days',t.duration_days,'review',t.review_days,'claim',t.claim_days,'mode',coalesce(d.mode,'basic'),'prizeDetails',to_jsonb(p)-'campaign_id','privacy','2026-12-07.1')::text,'UTF8')),'hex')
 FROM universe.community_campaign_terms t LEFT JOIN universe.community_engagement_drafts d USING(campaign_id) LEFT JOIN universe.community_prize_details p USING(campaign_id) WHERE t.campaign_id=campaign
$$;
CREATE OR REPLACE FUNCTION universe.community_notice_entry() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN INSERT INTO universe.community_notices(account_id,campaign_id,kind) VALUES(NEW.account_id,NEW.campaign_id,'entry') ON CONFLICT DO NOTHING; RETURN NEW; END $$;
DROP TRIGGER IF EXISTS community_notice_entry ON universe.community_entry_attestations;
CREATE TRIGGER community_notice_entry AFTER INSERT ON universe.community_entry_attestations FOR EACH ROW EXECUTE FUNCTION universe.community_notice_entry();
CREATE OR REPLACE FUNCTION universe.community_notice_winner() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN INSERT INTO universe.community_notices(account_id,campaign_id,kind) SELECT account_id,NEW.campaign_id,'winner' FROM universe.community_draw_snapshot WHERE campaign_id=NEW.campaign_id AND position=NEW.position ON CONFLICT DO NOTHING; RETURN NEW; END $$;
DROP TRIGGER IF EXISTS community_notice_winner ON universe.community_winners;
CREATE TRIGGER community_notice_winner AFTER INSERT ON universe.community_winners FOR EACH ROW EXECUTE FUNCTION universe.community_notice_winner();
INSERT INTO universe.community_notices(account_id,campaign_id,kind) SELECT s.account_id,w.campaign_id,'winner' FROM universe.community_winners w JOIN universe.community_draw_snapshot s USING(campaign_id,position) ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION universe.community_enter_v11(subject text,campaign uuid,request uuid,input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; c record; f text; p record; state text; result jsonb; fresh boolean;
BEGIN
 SELECT t.*,r.starts_at,r.ends_at INTO c FROM universe.community_campaign_terms t JOIN universe.reward_sweepstakes_campaigns r ON r.id=t.campaign_id WHERE t.campaign_id=campaign FOR UPDATE OF t;
 IF NOT FOUND OR c.status<>'active' OR now()<c.starts_at OR now()>=least(c.ends_at,c.next_review) THEN RETURN jsonb_build_object('ok',false,'error','Entry closed'); END IF;
 a:=universe.resolve_google(subject,'portal'); f:=universe.community_rules_fingerprint(campaign);
 IF input->>'fingerprint' IS DISTINCT FROM f THEN RETURN jsonb_build_object('ok',false,'error','Rules changed; refresh'); END IF;
 SELECT * INTO p FROM universe.community_profiles WHERE account_id=a FOR UPDATE;
 fresh:=input->>'mode'='register';
 IF fresh THEN
  state:=input->>'state';
  IF input->>'country' IS DISTINCT FROM 'US' OR NOT coalesce(state=ANY(c.jurisdictions),false) OR input->'ageConfirmed' IS DISTINCT FROM 'true'::jsonb OR input->'rulesAccepted' IS DISTINCT FROM 'true'::jsonb OR input->'privacyAccepted' IS DISTINCT FROM 'true'::jsonb THEN RETURN jsonb_build_object('ok',false,'error','Eligibility and acknowledgments required'); END IF;
 ELSE
  state:=p.jurisdiction;
  IF input->>'mode' IS DISTINCT FROM 'returning' OR p.account_id IS NULL OR NOT coalesce(state=ANY(c.jurisdictions),false) OR NOT EXISTS(SELECT 1 FROM universe.community_rules_acceptances WHERE account_id=a AND fingerprint=f AND jurisdiction=state) THEN RETURN jsonb_build_object('ok',false,'error','Updated registration required'); END IF;
 END IF;
 -- All writes (including entry, terms acceptance and profile) succeed together.
 result:=universe.community_enter(subject,campaign,request,state,c.rules_version);
 IF NOT coalesce((result->>'ok')::boolean,false) THEN RETURN result; END IF;
 IF fresh THEN
  INSERT INTO universe.community_profiles(account_id,country,jurisdiction,adult_confirmed_at,anonymous_directory,email_notices) VALUES(a,'US',state,now(),coalesce(input->'anonymousDirectory'='true'::jsonb,false),coalesce(input->'emailNotices'='true'::jsonb,true))
  ON CONFLICT(account_id) DO UPDATE SET jurisdiction=excluded.jurisdiction,adult_confirmed_at=excluded.adult_confirmed_at,anonymous_directory=excluded.anonymous_directory,email_notices=excluded.email_notices,updated_at=now();
  INSERT INTO universe.community_rules_acceptances(account_id,fingerprint,rules_version,privacy_version,campaign_id,jurisdiction) VALUES(a,f,c.rules_version,'2026-12-07.1',campaign,state) ON CONFLICT DO NOTHING;
 END IF;
 RETURN result||jsonb_build_object('confirmationId',(SELECT request_id FROM universe.reward_sweepstakes_tickets WHERE campaign_id=campaign AND account_id=a));
END $$;

CREATE OR REPLACE FUNCTION universe.community_experience(subject text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; base jsonb; c uuid; f text; p record;
BEGIN
 base:=universe.community_status(subject); SELECT id INTO a FROM universe.accounts WHERE google_subject=subject;
 c:=(base->'campaign'->>'id')::uuid; f:=universe.community_rules_fingerprint(c);
 SELECT * INTO p FROM universe.community_profiles WHERE account_id=a;
 IF c IS NOT NULL THEN
 base:=jsonb_set(base,'{campaign}',base->'campaign'||jsonb_build_object('fingerprint',f,'privacyVersion','2026-12-07.1','validEntries',base->'campaign'->'participants','prize',coalesce((SELECT to_jsonb(d)-'campaign_id' FROM universe.community_prize_details d WHERE campaign_id=c),jsonb_build_object('title','Cash prize','category','cash','description','Cash prize, no fee to claim','currency','USD','shipping_required',false)),'canReturn',EXISTS(SELECT 1 FROM universe.community_rules_acceptances WHERE account_id=a AND fingerprint=f AND jurisdiction=p.jurisdiction)));
 END IF;
 RETURN base||jsonb_build_object(
 'profile',CASE WHEN p.account_id IS NULL THEN NULL ELSE jsonb_build_object('country',p.country,'state',p.jurisdiction,'anonymousDirectory',p.anonymous_directory,'emailNotices',p.email_notices,'smsEnabled',false) END,
 'myEntries',coalesce((SELECT jsonb_agg(q) FROM (SELECT r.id AS "campaignId",r.title,t.request_id AS "confirmationId",a0.accepted_at AS "enteredAt",a0.rules_version AS "rulesVersion",a0.excluded_at IS NULL AS eligible FROM universe.community_entry_attestations a0 JOIN universe.reward_sweepstakes_tickets t USING(campaign_id,account_id) JOIN universe.reward_sweepstakes_campaigns r ON r.id=t.campaign_id WHERE a0.account_id=a ORDER BY a0.accepted_at DESC LIMIT 100) q),'[]'::jsonb),
 'history',coalesce((SELECT jsonb_agg(q) FROM (SELECT r.id AS "campaignId",r.title,t.prize_cents AS "prizeCents",p0.title AS "prizeTitle",p0.description AS "prizeDescription",r.starts_at AS "startsAt",t.cutoff AS "closedAt",w.drawn_at AS "drawnAt",t.status,t.rules_version AS "rulesVersion",t.rules_text AS "rulesText",(SELECT count(*) FROM universe.community_draw_snapshot s WHERE s.campaign_id=r.id) AS "validEntries",(SELECT count(DISTINCT account_id) FROM universe.community_draw_snapshot s WHERE s.campaign_id=r.id) AS participants,CASE WHEN w.campaign_id IS NULL THEN NULL ELSE 'Winner · '||left(md5(w.campaign_id::text||':'||w.position::text),10) END AS winner,CASE WHEN w.campaign_id IS NULL THEN NULL WHEN d.state IS NOT NULL THEN d.state WHEN w.claimed_at IS NOT NULL THEN 'submitted' WHEN now()>w.claim_deadline THEN 'expired' ELSE 'pending' END AS "claimStatus",pr.status AS "fulfillmentStatus" FROM universe.community_campaign_terms t JOIN universe.reward_sweepstakes_campaigns r ON r.id=t.campaign_id LEFT JOIN universe.community_prize_details p0 ON p0.campaign_id=r.id LEFT JOIN universe.community_winners w ON w.campaign_id=r.id LEFT JOIN universe.community_claim_details d ON d.campaign_id=r.id LEFT JOIN universe.community_prize_reservations pr ON pr.campaign_id=r.id WHERE t.status IN ('drawn','empty') ORDER BY t.cutoff DESC LIMIT 30) q),'[]'::jsonb),
 'wins',coalesce((SELECT jsonb_agg(q) FROM (SELECT w.campaign_id AS "campaignId",r.title,t.prize_cents AS "prizeCents",coalesce(pd.title,'Cash prize') AS "prizeTitle",coalesce(pd.shipping_required,false) AS "shippingRequired",w.drawn_at AS "drawnAt",w.claim_deadline AS "claimDeadline",w.claimed_at IS NOT NULL AS claimed,CASE WHEN d.state IS NOT NULL THEN d.state WHEN now()>w.claim_deadline THEN 'expired' WHEN w.claimed_at IS NOT NULL THEN 'submitted' ELSE 'pending' END AS "claimStatus",d.carrier,d.tracking,d.shipped_at AS "shippedAt",d.estimated_delivery AS "estimatedDelivery",t.contact AS support FROM universe.community_winners w JOIN universe.community_draw_snapshot s USING(campaign_id,position) JOIN universe.community_campaign_terms t USING(campaign_id) JOIN universe.reward_sweepstakes_campaigns r ON r.id=w.campaign_id LEFT JOIN universe.community_prize_details pd USING(campaign_id) LEFT JOIN universe.community_claim_details d USING(campaign_id) WHERE s.account_id=a ORDER BY w.drawn_at DESC LIMIT 30) q),'[]'::jsonb),
 'notices',coalesce((SELECT jsonb_agg(q) FROM (SELECT id,campaign_id AS "campaignId",kind,created_at AS "createdAt",read_at AS "readAt" FROM universe.community_notices WHERE account_id=a ORDER BY created_at DESC LIMIT 100) q),'[]'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION universe.community_directory(campaign uuid,page integer) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('participants',count(*),'visible',count(*) FILTER(WHERE p.anonymous_directory),'items',coalesce((SELECT jsonb_agg(q) FROM (SELECT 'Participant · '||left(md5(t.request_id::text),12) AS label,1 AS entries FROM universe.community_entry_attestations e JOIN universe.community_profiles p1 USING(account_id) JOIN universe.reward_sweepstakes_tickets t USING(campaign_id,account_id) WHERE e.campaign_id=campaign AND e.excluded_at IS NULL AND p1.anonymous_directory AND EXISTS(SELECT 1 FROM universe.community_campaign_terms t0 WHERE t0.campaign_id=campaign AND t0.status='active') ORDER BY t.request_id OFFSET greatest(0,least(page,1000))*25 LIMIT 25) q),'[]'::jsonb))
 FROM universe.community_entry_attestations e LEFT JOIN universe.community_profiles p USING(account_id) JOIN universe.community_campaign_terms ct USING(campaign_id) WHERE e.campaign_id=campaign AND ct.status='active' AND e.excluded_at IS NULL
$$;
CREATE OR REPLACE FUNCTION universe.community_preferences(subject text,input jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE universe.community_profiles p SET anonymous_directory=CASE WHEN input?'anonymousDirectory' THEN coalesce(input->'anonymousDirectory'='true'::jsonb,false) ELSE p.anonymous_directory END,email_notices=CASE WHEN input?'emailNotices' THEN coalesce(input->'emailNotices'='true'::jsonb,false) ELSE p.email_notices END,sms_consent=false,updated_at=now() FROM universe.accounts a WHERE p.account_id=a.id AND a.google_subject=subject;
 RETURN jsonb_build_object('ok',FOUND);
END $$;
CREATE OR REPLACE FUNCTION universe.community_read_notice(subject text,notice uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN UPDATE universe.community_notices n SET read_at=coalesce(read_at,now()) FROM universe.accounts a WHERE n.account_id=a.id AND a.google_subject=subject AND n.id=notice;RETURN jsonb_build_object('ok',FOUND); END $$;
CREATE OR REPLACE FUNCTION universe.community_claim_v11(subject text,campaign uuid,ciphertext text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE a uuid; w record; shipping boolean;
BEGIN
 SELECT id INTO a FROM universe.accounts WHERE google_subject=subject;
 SELECT w0.* INTO w FROM universe.community_winners w0 JOIN universe.community_draw_snapshot s USING(campaign_id,position) WHERE w0.campaign_id=campaign AND s.account_id=a FOR UPDATE OF w0;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Claim unavailable'); END IF;
 IF EXISTS(SELECT 1 FROM universe.community_claim_details WHERE campaign_id=campaign AND account_id=a) THEN RETURN jsonb_build_object('ok',true,'alreadySubmitted',true); END IF;
 IF EXISTS(SELECT 1 FROM universe.community_prize_reservations WHERE campaign_id=campaign AND status='paid') THEN RETURN jsonb_build_object('ok',false,'error','Already fulfilled'); END IF;
 IF now()>w.claim_deadline THEN RETURN jsonb_build_object('ok',false,'error','Claim period expired'); END IF;
 SELECT coalesce((SELECT shipping_required FROM universe.community_prize_details WHERE campaign_id=campaign),false) INTO shipping;
 IF shipping AND (ciphertext IS NULL OR length(ciphertext)>10000 OR ciphertext !~ '^v1[.]') OR NOT shipping AND ciphertext IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'error','Invalid claim details'); END IF;
 INSERT INTO universe.community_claim_details(campaign_id,account_id,shipping_ciphertext) VALUES(campaign,a,ciphertext);
 UPDATE universe.community_winners SET claimed_at=coalesce(claimed_at,now()) WHERE campaign_id=campaign;
 INSERT INTO universe.community_notices(account_id,campaign_id,kind) VALUES(a,campaign,'claim') ON CONFLICT DO NOTHING;
 RETURN jsonb_build_object('ok',true);
END $$;
CREATE OR REPLACE FUNCTION universe.community_admin_v11(actor text,action text,input jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c uuid; p record; cat text; result jsonb; conf text;
BEGIN
 PERFORM pg_advisory_xact_lock(817400);
 IF action='status' THEN RETURN universe.community_admin(actor,action,input)||jsonb_build_object('profiles',(SELECT count(*) FROM universe.community_profiles),'notices',(SELECT count(*) FROM universe.community_notices),'claims',coalesce((SELECT jsonb_agg(q) FROM (SELECT campaign_id,state,submitted_at,approved_at,shipped_at,fulfilled_at,shipping_ciphertext IS NOT NULL AS "hasShipping" FROM universe.community_claim_details ORDER BY submitted_at DESC LIMIT 100) q),'[]'::jsonb),'prizes',coalesce((SELECT jsonb_agg(d) FROM universe.community_prize_details d),'[]'::jsonb)); END IF;
 IF action IN ('draft','pause','resume','exclude') THEN
  result:=universe.community_admin(actor,action,input);
  IF action='draft' THEN
   c:=(result->>'campaignId')::uuid;cat:=coalesce(input->>'prizeCategory','cash');
   IF cat NOT IN ('cash','gift_card','digital','merchandise','gaming_accessory','electronics','sponsor_product','crypto') THEN RAISE EXCEPTION 'Invalid category'; END IF;
   INSERT INTO universe.community_prize_details(campaign_id,category,title,description,fulfillment_method,shipping_required,shipping_cents,email_cents,sms_cents,processing_cents,other_cents)
   VALUES(c,cat,left(coalesce(nullif(input->>'prizeTitle',''),'Cash prize'),120),left(coalesce(nullif(input->>'prizeDescription',''),'Free giveaway prize'),1000),CASE WHEN cat IN ('merchandise','gaming_accessory','electronics','sponsor_product') THEN 'shipping' ELSE 'manual' END,cat IN ('merchandise','gaming_accessory','electronics','sponsor_product'),coalesce((input->>'shippingCents')::integer,0),coalesce((input->>'emailCents')::integer,0),coalesce((input->>'smsCents')::integer,0),coalesce((input->>'processingCents')::integer,0),coalesce((input->>'otherCents')::integer,0));
   IF input?'claimDays' THEN UPDATE universe.community_campaign_terms SET claim_days=(input->>'claimDays')::integer WHERE campaign_id=c; END IF;
  END IF;
  RETURN result;
 END IF;
 c:=(input->>'campaignId')::uuid;
 IF action='activate' THEN
  SELECT * INTO p FROM universe.community_prize_details WHERE campaign_id=c;
  IF FOUND AND (p.category='crypto' OR p.shipping_required OR p.shipping_cents+p.email_cents+p.sms_cents+p.processing_cents+p.other_cents>0) THEN RAISE EXCEPTION 'Additional spending or prize type not approved'; END IF;
  RETURN universe.community_admin(actor,action,input);
 END IF;
 IF action='review_claim' THEN
  IF input->>'confirmation' IS DISTINCT FROM 'ELIGIBILITY VERIFIED' THEN RAISE EXCEPTION 'Review required'; END IF;
  UPDATE universe.community_claim_details SET state='approved',approved_at=now() WHERE campaign_id=c AND state='submitted';
 ELSIF action='ship' THEN
  IF input->>'confirmation' IS DISTINCT FROM 'RECORD EXTERNAL SHIPMENT' OR length(coalesce(input->>'carrier','')) NOT BETWEEN 1 AND 60 OR length(coalesce(input->>'tracking','')) NOT BETWEEN 3 AND 100 THEN RAISE EXCEPTION 'Shipment details required'; END IF;
  UPDATE universe.community_claim_details SET state='shipped',carrier=input->>'carrier',tracking=input->>'tracking',shipped_at=now(),estimated_delivery=nullif(input->>'estimatedDelivery','')::date WHERE campaign_id=c AND state='approved' AND shipping_ciphertext IS NOT NULL;
 ELSIF action='fulfill' THEN
  IF NOT EXISTS(SELECT 1 FROM universe.community_claim_details WHERE campaign_id=c AND state IN ('approved','shipped')) THEN RAISE EXCEPTION 'Approve claim first'; END IF;
  IF EXISTS(SELECT 1 FROM universe.community_prize_details pd0 WHERE pd0.campaign_id=c AND pd0.shipping_required) AND NOT EXISTS(SELECT 1 FROM universe.community_claim_details WHERE campaign_id=c AND state='shipped') THEN RAISE EXCEPTION 'Record shipment first'; END IF;
  result:=universe.community_admin(actor,action,input);
  UPDATE universe.community_claim_details SET state='fulfilled',fulfilled_at=now() WHERE campaign_id=c;
  INSERT INTO universe.community_notices(account_id,campaign_id,kind) SELECT account_id,campaign_id,'fulfilled' FROM universe.community_claim_details WHERE campaign_id=c ON CONFLICT DO NOTHING;
 ELSIF action='delete_shipping' THEN
  IF input->>'confirmation' IS DISTINCT FROM 'RETENTION REVIEWED' THEN RAISE EXCEPTION 'Retention review required'; END IF;
  UPDATE universe.community_claim_details SET shipping_ciphertext=NULL,shipping_deleted_at=now() WHERE campaign_id=c AND state='fulfilled' AND fulfilled_at<now()-interval '30 days' AND shipping_ciphertext IS NOT NULL;
 ELSIF action='view_shipping' THEN
  IF input->>'confirmation' IS DISTINCT FROM 'AUTHORIZED FULFILLMENT ACCESS' THEN RAISE EXCEPTION 'Access confirmation required'; END IF;
  INSERT INTO universe.community_audit(actor,action,campaign_id) VALUES(actor,action,c);
  RETURN jsonb_build_object('ok',true,'ciphertext',(SELECT shipping_ciphertext FROM universe.community_claim_details WHERE campaign_id=c AND state IN ('approved','shipped')));
 ELSE RAISE EXCEPTION 'Unsupported action'; END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'Claim action unavailable'; END IF;
 INSERT INTO universe.community_audit(actor,action,campaign_id) VALUES(actor,action,c);
 RETURN jsonb_build_object('ok',true);
END $$;
CREATE OR REPLACE FUNCTION universe.community_tick_v11() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 result:=universe.community_tick();
 INSERT INTO universe.community_notices(account_id,campaign_id,kind) SELECT s.account_id,w.campaign_id,'deadline' FROM universe.community_winners w JOIN universe.community_draw_snapshot s USING(campaign_id,position) WHERE w.claimed_at IS NULL AND w.claim_deadline>now() AND w.claim_deadline<now()+interval '3 days' ON CONFLICT DO NOTHING;
 RETURN result;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA universe FROM PUBLIC;
REVOKE ALL ON FUNCTION universe.community_rules_fingerprint(uuid),universe.community_enter_v11(text,uuid,uuid,jsonb),universe.community_experience(text),universe.community_directory(uuid,integer),universe.community_preferences(text,jsonb),universe.community_read_notice(text,uuid),universe.community_claim_v11(text,uuid,text),universe.community_admin_v11(text,text,jsonb),universe.community_tick_v11(),universe.community_notice_entry(),universe.community_notice_winner() FROM PUBLIC;
COMMIT;
