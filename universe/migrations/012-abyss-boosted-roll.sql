BEGIN;
-- A distinct entry point prevents an older ledger from charging 500 for a
-- 50 SP confirmation. Both versions consult the same request receipts.
CREATE OR REPLACE FUNCTION universe.abyss_respin_v2(subject text,request uuid,ship integer,rarity text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE target uuid; prior universe.abyss_respin_receipts%ROWTYPE; available bigint; remaining integer:=50; category text; debit integer; charged boolean;
BEGIN
 IF request IS NULL OR ship IS NULL OR rarity IS NULL OR subject IS NULL OR length(subject) NOT BETWEEN 1 AND 255 OR ship NOT BETWEEN 1 AND 3 OR rarity NOT IN ('red','green','blue','orange','purple') THEN RAISE EXCEPTION 'Invalid respin'; END IF;
 target:=universe.resolve_google(subject,'abyss');
 PERFORM 1 FROM universe.accounts WHERE id=target FOR UPDATE;
 SELECT coalesce(sum(delta),0)::bigint INTO available FROM universe.points_entries WHERE account_id=target;
 SELECT * INTO prior FROM universe.abyss_respin_receipts WHERE request_id=request;
 IF FOUND THEN
  IF ROW(prior.account_id,prior.ship_number,prior.color) IS DISTINCT FROM ROW(target,ship,rarity) THEN RAISE EXCEPTION 'Conflicting respin'; END IF;
  RETURN jsonb_build_object('charged',prior.charged,'balance',available);
 END IF;
 charged:=available>=50;
 IF charged THEN
  FOREACH category IN ARRAY ARRAY['promotional','earned','purchased'] LOOP
   SELECT least(remaining,coalesce(sum(delta),0))::integer INTO debit FROM universe.points_entries WHERE account_id=target AND bucket=category;
   IF debit>0 THEN
    PERFORM universe.post_points(target,category,-debit,'abyss','ship_respin',request::text||':'||category);
    remaining:=remaining-debit;
   END IF;
   EXIT WHEN remaining=0;
  END LOOP;
  IF remaining<>0 THEN RAISE EXCEPTION 'Insufficient SP'; END IF;
  available:=available-50;
 END IF;
 INSERT INTO universe.abyss_respin_receipts(request_id,account_id,ship_number,color,charged) VALUES(request,target,ship,rarity,charged);
 RETURN jsonb_build_object('charged',charged,'balance',available);
END $$;
REVOKE ALL ON FUNCTION universe.abyss_respin_v2(text,uuid,integer,text) FROM PUBLIC;
REVOKE ALL ON TABLE universe.abyss_respin_receipts FROM PUBLIC;
COMMIT;
