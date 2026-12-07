BEGIN;
CREATE TABLE IF NOT EXISTS universe.cheat_bank_unlocks (
 account_id uuid NOT NULL REFERENCES universe.accounts(id),
 bank_key text NOT NULL CHECK(length(bank_key) BETWEEN 1 AND 200),
 id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
 points integer NOT NULL CHECK(points>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,bank_key)
);
CREATE OR REPLACE FUNCTION universe.cheat_full_test_access(subject text, bank text, unlock boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE target uuid; cost integer; available bigint; remaining integer; category text; debit integer; event uuid; opened boolean; enabled boolean;
BEGIN
 IF subject IS NULL OR length(subject) NOT BETWEEN 1 AND 255 OR bank IS NULL OR length(bank) NOT BETWEEN 1 AND 200 OR unlock IS NULL THEN RAISE EXCEPTION 'Invalid request'; END IF;
 SELECT points,active INTO cost,enabled FROM universe.prices WHERE feature='timed_exam';
 cost:=coalesce(cost,3000); enabled:=coalesce(enabled,false);
 SELECT id INTO target FROM universe.accounts WHERE google_subject=subject;
 IF unlock AND enabled THEN
  target:=universe.resolve_google(subject,'cheat');
  PERFORM 1 FROM universe.accounts WHERE id=target FOR UPDATE;
 END IF;
 SELECT EXISTS(SELECT 1 FROM universe.cheat_bank_unlocks WHERE account_id=target AND bank_key=bank) INTO opened;
 SELECT coalesce(sum(delta),0)::bigint INTO available FROM universe.points_entries WHERE account_id=target;
 IF unlock AND enabled AND NOT opened AND available>=cost THEN
  INSERT INTO universe.cheat_bank_unlocks(account_id,bank_key,points) VALUES(target,bank,cost) RETURNING id INTO event;
  remaining:=cost;
  FOREACH category IN ARRAY ARRAY['promotional','earned','purchased'] LOOP
   SELECT least(remaining,coalesce(sum(delta),0))::integer INTO debit FROM universe.points_entries WHERE account_id=target AND bucket=category;
   IF debit>0 THEN
    PERFORM universe.post_points(target,category,-debit,'cheat','timed_exam',event::text||':'||category);
    remaining:=remaining-debit;
   END IF;
   EXIT WHEN remaining=0;
  END LOOP;
  IF remaining<>0 THEN RAISE EXCEPTION 'Insufficient SP'; END IF;
  opened:=true;available:=available-cost;
 END IF;
 RETURN jsonb_build_object('enabled',enabled,'unlocked',opened,'cost',cost,'balance',available);
END $$;
REVOKE ALL ON FUNCTION universe.cheat_full_test_access(text,text,boolean) FROM PUBLIC;
REVOKE ALL ON TABLE universe.cheat_bank_unlocks FROM PUBLIC;
COMMIT;

