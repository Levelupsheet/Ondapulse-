CREATE TABLE IF NOT EXISTS market_snapshots (
  kind text PRIMARY KEY CHECK (kind IN ('full','intraday')),
  generated_at timestamptz NOT NULL,
  parent_generated_at timestamptz,
  payload jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS research_briefs (
  asset_id text PRIMARY KEY,
  input_key text NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  brief jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS research_budget (
  month date PRIMARY KEY,
  reserved_microusd bigint NOT NULL CHECK (reserved_microusd >= 0)
);

CREATE TABLE IF NOT EXISTS user_workspaces (
  subject text PRIMARY KEY,
  revision integer NOT NULL DEFAULT 1,
  payload jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS quote_daily_usage (
  day date NOT NULL,
  scope text NOT NULL,
  requests integer NOT NULL CHECK (requests >= 0),
  PRIMARY KEY (day, scope)
);

CREATE TABLE IF NOT EXISTS account_sessions (
  token_hash text PRIMARY KEY,
  subject text NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS account_sessions_expiry ON account_sessions (expires_at);

CREATE TABLE IF NOT EXISTS account_memberships (
  subject text PRIMARY KEY,
  plan text NOT NULL CHECK (plan IN ('pro', 'connect')),
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS account_portfolios (
  subject text PRIMARY KEY,
  revision integer NOT NULL DEFAULT 1,
  holdings jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS market_job_health (
  kind text PRIMARY KEY CHECK (kind IN ('full','intraday')),
  last_started_at timestamptz NOT NULL,
  last_finished_at timestamptz,
  last_success_at timestamptz,
  outcome text NOT NULL CHECK (outcome IN ('running','success','failed'))
);

CREATE TABLE IF NOT EXISTS market_price_observations (
  asset_id text NOT NULL,
  observed_at timestamptz NOT NULL,
  price double precision NOT NULL CHECK (price > 0),
  PRIMARY KEY (asset_id, observed_at)
);

CREATE INDEX IF NOT EXISTS market_price_observations_time ON market_price_observations (observed_at);
