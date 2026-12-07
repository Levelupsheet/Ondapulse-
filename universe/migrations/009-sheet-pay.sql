BEGIN;
CREATE TABLE IF NOT EXISTS universe.pay_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 emergency_stop boolean NOT NULL DEFAULT true,
 max_trade numeric(78,0) NOT NULL DEFAULT 0 CHECK(max_trade>=0),
 max_daily numeric(78,0) NOT NULL DEFAULT 0 CHECK(max_daily>=0),
 min_net_usdc numeric(78,0) NOT NULL DEFAULT 0 CHECK(min_net_usdc>=0),
 treasury_address text CHECK(treasury_address ~ '^0x[0-9a-f]{40}$' AND treasury_address<>'0xe4e461e85a35a172b5d4a2a17f4bc57fd4340a9e')
);
INSERT INTO universe.pay_control(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS universe.pay_intents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL REFERENCES universe.accounts(id),
 method text NOT NULL CHECK(method IN ('paypal','sheet')),
 points integer NOT NULL REFERENCES universe.points_bundles(points),
 cents integer NOT NULL CHECK(cents>0),
 token_atomic numeric(78,0) CHECK(token_atomic>0),
 deposit_address text UNIQUE CHECK(deposit_address ~ '^0x[0-9a-f]{40}$'),
 provider_order text UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL CHECK(expires_at>created_at),
 CHECK((method='sheet' AND token_atomic IS NOT NULL AND deposit_address IS NOT NULL AND provider_order IS NULL) OR (method='paypal' AND token_atomic IS NULL AND deposit_address IS NULL))
);
CREATE TABLE IF NOT EXISTS universe.pay_receipts (
 intent_id uuid PRIMARY KEY REFERENCES universe.pay_intents(id),
 method text NOT NULL CHECK(method IN ('paypal','sheet')),
 external_id text NOT NULL CHECK(length(external_id) BETWEEN 1 AND 200),
 verified_amount numeric(78,0) NOT NULL CHECK(verified_amount>0),
 purchased_points integer NOT NULL CHECK(purchased_points>0),
 credited_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(method,external_id)
);
CREATE TABLE IF NOT EXISTS universe.pay_treasury_allocations (
 intent_id uuid PRIMARY KEY REFERENCES universe.pay_receipts(intent_id),
 received_atomic numeric(78,0) NOT NULL CHECK(received_atomic>0),
 burn_reserved_atomic numeric(78,0) NOT NULL CHECK(burn_reserved_atomic>=0),
 treasury_atomic numeric(78,0) NOT NULL CHECK(treasury_atomic>=0),
 CHECK(burn_reserved_atomic+treasury_atomic=received_atomic)
);
CREATE TABLE IF NOT EXISTS universe.pay_refund_reviews (
 intent_id uuid PRIMARY KEY REFERENCES universe.pay_receipts(intent_id),
 provider_event text NOT NULL UNIQUE,
 reason text NOT NULL CHECK(length(reason) BETWEEN 1 AND 500),
 opened_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz
);
-- Only a dedicated, independently audited verifier may ever receive EXECUTE.
-- This routine consumes evidence already verified server-to-server; it is never exposed to browsers.
CREATE OR REPLACE FUNCTION universe.pay_credit(quote_id uuid, provider text, external_ref text, observed numeric)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE q universe.pay_intents%ROWTYPE; existing universe.pay_receipts%ROWTYPE; n integer; reserve numeric;
BEGIN
 IF (SELECT emergency_stop FROM universe.pay_control WHERE singleton) IS DISTINCT FROM false THEN RAISE EXCEPTION 'Payments suspended'; END IF;
 SELECT * INTO q FROM universe.pay_intents WHERE id=quote_id FOR UPDATE;
 IF NOT FOUND OR q.method IS DISTINCT FROM provider OR observed IS NULL OR observed<=0 OR external_ref IS NULL OR length(external_ref) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid receipt'; END IF;
 SELECT * INTO existing FROM universe.pay_receipts WHERE intent_id=q.id;
 IF FOUND THEN
  IF existing.external_id=external_ref AND existing.verified_amount=observed THEN RETURN existing.purchased_points; END IF;
  RAISE EXCEPTION 'Conflicting receipt';
 END IF;
 IF (q.method='paypal' AND observed<>q.cents) OR (q.method='sheet' AND observed<>q.token_atomic) THEN RAISE EXCEPTION 'Amount mismatch'; END IF;
 -- Bonus belongs to purchased bucket, not earned, so it cannot fund sweepstakes.
 n:=CASE WHEN q.method='sheet' THEN (q.points*120)/100 ELSE q.points END;
 INSERT INTO universe.pay_receipts VALUES(q.id,q.method,external_ref,observed,n,now());
 PERFORM universe.post_points(q.account_id,'purchased',n,'portal','sheet_pay',q.id::text);
 IF q.method='sheet' THEN
  reserve:=floor(observed/5);
  INSERT INTO universe.pay_treasury_allocations VALUES(q.id,observed,reserve,observed-reserve);
 END IF;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION universe.pay_credit(uuid,text,text,numeric) FROM PUBLIC;
REVOKE ALL ON TABLE universe.pay_control,universe.pay_intents,universe.pay_receipts,universe.pay_treasury_allocations,universe.pay_refund_reviews FROM PUBLIC;
COMMIT;
