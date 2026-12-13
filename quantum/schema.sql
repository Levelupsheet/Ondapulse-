BEGIN;
CREATE TABLE IF NOT EXISTS quantum_results(
 race uuid NOT NULL,subject text NOT NULL,ship text NOT NULL,track smallint NOT NULL CHECK(track BETWEEN 0 AND 7),
 position smallint NOT NULL CHECK(position BETWEEN 1 AND 6),total double precision NOT NULL CHECK(total>0),
 best double precision NOT NULL CHECK(best>0),xp integer NOT NULL CHECK(xp>=0),ship_xp integer NOT NULL CHECK(ship_xp>=0),
 points integer NOT NULL DEFAULT 0 CHECK(points BETWEEN 0 AND 10),season text NOT NULL,valid boolean NOT NULL DEFAULT true,
 created timestamptz DEFAULT now(),PRIMARY KEY(race,subject));
CREATE INDEX IF NOT EXISTS quantum_board ON quantum_results(season,track,total) WHERE valid;
CREATE INDEX IF NOT EXISTS quantum_history ON quantum_results(subject,created);
CREATE TABLE IF NOT EXISTS quantum_excluded(subject text PRIMARY KEY, reason text NOT NULL);
CREATE TABLE IF NOT EXISTS quantum_audit(at timestamptz DEFAULT now(),actor text DEFAULT current_user, race uuid,subject text,reason text NOT NULL);
COMMIT;
