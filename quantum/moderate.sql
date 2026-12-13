-- Run under a restricted database operator role with psql variables race_id, pilot and reason.
BEGIN;
WITH revoked AS (
 UPDATE quantum_results SET valid=false WHERE race=:'race_id'::uuid AND subject=:'pilot' AND valid RETURNING race,subject
) INSERT INTO quantum_audit(race,subject,reason) SELECT race,subject,:'reason' FROM revoked;
COMMIT;
