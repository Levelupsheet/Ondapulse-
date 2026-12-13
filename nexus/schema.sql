BEGIN;
CREATE TABLE IF NOT EXISTS nexus_results (
 match_id uuid NOT NULL, subject text NOT NULL, hero text NOT NULL, mode text NOT NULL,
 result text NOT NULL CHECK (result IN ('victory','defeat')), duration int NOT NULL,
 xp int NOT NULL CHECK(xp BETWEEN 0 AND 100), stats jsonb NOT NULL,
 sp int NOT NULL DEFAULT 0 CHECK(sp=0), valid boolean NOT NULL DEFAULT true,
 created timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(match_id,subject)
);
CREATE INDEX IF NOT EXISTS nexus_profile ON nexus_results(subject,created DESC);
CREATE TABLE IF NOT EXISTS nexus_reports (
 match_id uuid, reporter text, target text NOT NULL, created timestamptz DEFAULT now(),
 PRIMARY KEY(match_id,reporter)
);
COMMIT;
