BEGIN;
-- Grant EXECUTE on these two functions only to a dedicated Abyss reward service role.
CREATE OR REPLACE FUNCTION universe.credit_abyss_flight(subject text, run_id uuid, points integer)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE account uuid;
BEGIN
 IF points IS NULL OR points<0 OR run_id IS NULL THEN RAISE EXCEPTION 'Invalid reward'; END IF;
 account:=universe.resolve_google(subject,'abyss');
 IF points>0 THEN
  PERFORM universe.post_points(account,'earned',points,'abyss','verified_flight',run_id::text);
 END IF;
 RETURN (SELECT coalesce(sum(delta),0)::bigint FROM universe.points_entries WHERE account_id=account);
END $$;
CREATE OR REPLACE FUNCTION universe.abyss_balance(subject text)
RETURNS bigint LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT coalesce(sum(p.delta),0)::bigint FROM universe.accounts a JOIN universe.points_entries p ON p.account_id=a.id WHERE a.google_subject=subject
$$;
REVOKE ALL ON FUNCTION universe.credit_abyss_flight(text,uuid,integer),universe.abyss_balance(text) FROM PUBLIC;
COMMIT;
