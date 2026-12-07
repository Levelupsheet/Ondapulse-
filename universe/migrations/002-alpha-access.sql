BEGIN;
CREATE TABLE IF NOT EXISTS universe.prices (
  feature text PRIMARY KEY,
  points integer NOT NULL CHECK(points > 0),
  active boolean NOT NULL DEFAULT false
);
INSERT INTO universe.prices(feature,points) VALUES
 ('alpha_discovery',30),('deep_space',200),('timed_exam',3000),('ai_interview',100),('new_account_trial',50)
ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS universe.points_bundles (
  points integer PRIMARY KEY CHECK(points > 0),
  usd_cents integer NOT NULL CHECK(usd_cents > 0),
  active boolean NOT NULL DEFAULT false
);
INSERT INTO universe.points_bundles(points,usd_cents) VALUES
 (100,199),(300,499),(650,999),(1400,1999),(4000,4999) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS universe.alpha_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES universe.accounts,
  starts_at timestamptz NOT NULL, expires_at timestamptz NOT NULL CHECK(expires_at>starts_at),
  price integer NOT NULL CHECK(price>0)
);
CREATE INDEX IF NOT EXISTS alpha_access_expiry ON universe.alpha_access(account_id,expires_at DESC);
CREATE TABLE IF NOT EXISTS universe.alpha_requests (
  account_id uuid NOT NULL REFERENCES universe.accounts, request_id uuid NOT NULL,
  access_id uuid NOT NULL REFERENCES universe.alpha_access, PRIMARY KEY(account_id,request_id)
);
CREATE OR REPLACE FUNCTION universe.unlock_alpha(target uuid, request uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE access uuid; cost integer; remaining integer; available numeric; debit integer;
  category text; instant timestamptz;
BEGIN
  IF request IS NULL THEN RAISE EXCEPTION 'Request ID required'; END IF;
  PERFORM 1 FROM universe.accounts WHERE id=target FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown account'; END IF;
  SELECT access_id INTO access FROM universe.alpha_requests WHERE account_id=target AND request_id=request;
  IF FOUND THEN RETURN access; END IF;
  instant := clock_timestamp();
  SELECT id INTO access FROM universe.alpha_access WHERE account_id=target AND expires_at>instant
    ORDER BY expires_at DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT points INTO cost FROM universe.prices WHERE feature='alpha_discovery' AND active;
    IF NOT FOUND THEN RAISE EXCEPTION 'Alpha unlock disabled'; END IF;
    INSERT INTO universe.alpha_access(account_id,starts_at,expires_at,price)
      VALUES(target,instant,instant+interval '24 hours',cost) RETURNING id INTO access;
    remaining := cost;
    FOREACH category IN ARRAY ARRAY['promotional','earned','purchased'] LOOP
      SELECT coalesce(sum(delta),0) INTO available FROM universe.points_entries WHERE account_id=target AND bucket=category;
      debit := least(remaining,available);
      IF debit>0 THEN
        PERFORM universe.post_points(target,category,-debit,'onda','alpha_discovery',access::text || ':' || category);
        remaining := remaining-debit;
      END IF;
      EXIT WHEN remaining=0;
    END LOOP;
    IF remaining>0 THEN RAISE EXCEPTION 'Insufficient points'; END IF;
  END IF;
  INSERT INTO universe.alpha_requests VALUES(target,request,access);
  RETURN access;
END $$;
REVOKE ALL ON FUNCTION universe.unlock_alpha(uuid,uuid) FROM PUBLIC;
COMMIT;

