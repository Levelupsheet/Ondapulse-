-- Run as the dedicated migration owner in the separate Universe database.
BEGIN;
CREATE SCHEMA IF NOT EXISTS universe;
REVOKE ALL ON SCHEMA universe FROM PUBLIC;
CREATE TABLE IF NOT EXISTS universe.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  google_subject text UNIQUE NOT NULL CHECK (length(google_subject) BETWEEN 1 AND 255),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS universe.points_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES universe.accounts(id),
  bucket text NOT NULL CHECK (bucket IN ('purchased','earned','promotional')),
  delta bigint NOT NULL CHECK (delta <> 0),
  application text NOT NULL CHECK (application IN ('universe','onda','cheat','abyss')),
  feature text NOT NULL CHECK (length(feature) BETWEEN 1 AND 128),
  event_key text NOT NULL CHECK (length(event_key) BETWEEN 1 AND 255),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application,event_key)
);
CREATE INDEX IF NOT EXISTS points_entries_account ON universe.points_entries(account_id,bucket,id);
CREATE OR REPLACE FUNCTION universe.post_points(
  target uuid, category text, amount bigint, app text, reason text, event text
) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE prior universe.points_entries%ROWTYPE;
BEGIN
  -- Serialize global event retries, including simultaneous requests for different users.
  PERFORM pg_advisory_xact_lock(hashtextextended(app || ':' || event,0));
  PERFORM 1 FROM universe.accounts WHERE id=target FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown account'; END IF;
  SELECT * INTO prior FROM universe.points_entries WHERE application=app AND event_key=event;
  IF FOUND THEN
    IF ROW(prior.account_id,prior.bucket,prior.delta,prior.feature)
       IS DISTINCT FROM ROW(target,category,amount,reason) THEN RAISE EXCEPTION 'Conflicting event'; END IF;
    RETURN prior.id;
  END IF;
  IF amount < 0 AND (SELECT coalesce(sum(delta),0) FROM universe.points_entries
                     WHERE account_id=target AND bucket=category) + amount < 0 THEN
    RAISE EXCEPTION 'Insufficient points';
  END IF;
  INSERT INTO universe.points_entries(account_id,bucket,delta,application,feature,event_key)
    VALUES(target,category,amount,app,reason,event) RETURNING id INTO prior.id;
  RETURN prior.id;
END $$;
REVOKE ALL ON FUNCTION universe.post_points(uuid,text,bigint,text,text,text) FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA universe FROM PUBLIC;
COMMIT;
