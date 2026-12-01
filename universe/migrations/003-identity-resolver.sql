BEGIN;
CREATE TABLE IF NOT EXISTS universe.identity_link_events (
  account_id uuid NOT NULL REFERENCES universe.accounts(id),
  application text NOT NULL CHECK(application IN ('onda','cheat','abyss','portal')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id,application)
);
CREATE OR REPLACE FUNCTION universe.resolve_google(subject text, app text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE account uuid;
BEGIN
  INSERT INTO universe.accounts(google_subject) VALUES(subject)
    ON CONFLICT(google_subject) DO UPDATE SET google_subject=excluded.google_subject
    RETURNING id INTO account;
  INSERT INTO universe.identity_link_events VALUES(account,app,now()) ON CONFLICT DO NOTHING;
  RETURN account;
END $$;
REVOKE ALL ON FUNCTION universe.resolve_google(text,text) FROM PUBLIC;
COMMIT;
