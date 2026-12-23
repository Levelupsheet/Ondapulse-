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

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'market_snapshots'::regclass
      AND conname = 'market_snapshots_kind_check' AND pg_get_constraintdef(oid) NOT LIKE '%crypto%') THEN
    ALTER TABLE market_snapshots DROP CONSTRAINT market_snapshots_kind_check;
    ALTER TABLE market_snapshots ADD CONSTRAINT market_snapshots_kind_check CHECK (kind IN ('full','intraday','crypto'));
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'market_job_health'::regclass
      AND conname = 'market_job_health_kind_check' AND pg_get_constraintdef(oid) NOT LIKE '%crypto%') THEN
    ALTER TABLE market_job_health DROP CONSTRAINT market_job_health_kind_check;
    ALTER TABLE market_job_health ADD CONSTRAINT market_job_health_kind_check CHECK (kind IN ('full','intraday','crypto'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS stock_catalog (
  provider_id text PRIMARY KEY,
  symbol text NOT NULL,
  exchange text NOT NULL,
  details jsonb NOT NULL,
  first_observed_at timestamptz NOT NULL DEFAULT now(),
  last_observed_at timestamptz NOT NULL DEFAULT now(),
  active_in_feed boolean NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS stock_catalog_symbol ON stock_catalog(symbol);
CREATE TABLE IF NOT EXISTS stock_catalog_events (
  provider_id text NOT NULL REFERENCES stock_catalog(provider_id),
  observed_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind IN ('symbol_change','exchange_change','feed_exit','feed_return')),
  before_value text,
  after_value text,
  PRIMARY KEY (provider_id, observed_at, kind)
);

CREATE TABLE IF NOT EXISTS account_price_alerts (
  subject text NOT NULL,
  asset_id text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('above','below')),
  target numeric NOT NULL CHECK (target > 0),
  was_met boolean NOT NULL DEFAULT false,
  last_notified_at timestamptz,
  PRIMARY KEY (subject,asset_id)
);
CREATE INDEX IF NOT EXISTS account_price_alerts_asset ON account_price_alerts(asset_id);

CREATE TABLE IF NOT EXISTS account_notifications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject text NOT NULL,
  asset_id text NOT NULL,
  direction text NOT NULL,
  target numeric NOT NULL,
  observed_price double precision NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS account_notifications_subject ON account_notifications(subject,id DESC);

CREATE TABLE IF NOT EXISTS asset_score_history (
  asset_id text NOT NULL,
  observed_at timestamptz NOT NULL,
  scan_kind text NOT NULL,
  score jsonb NOT NULL,
  PRIMARY KEY (asset_id,observed_at,scan_kind)
);
CREATE INDEX IF NOT EXISTS asset_score_history_time ON asset_score_history(observed_at);

CREATE TABLE IF NOT EXISTS investment_transactions (
  subject text NOT NULL,
  request_id uuid NOT NULL,
  entry jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subject,request_id)
);
CREATE INDEX IF NOT EXISTS investment_transactions_subject_date
  ON investment_transactions(subject,(entry->>'date'),created_at,request_id);

CREATE TABLE IF NOT EXISTS investment_corrections (
  subject text NOT NULL,
  transaction_id uuid NOT NULL,
  corrected_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  prior_entry jsonb NOT NULL,
  PRIMARY KEY(subject, transaction_id, corrected_at),
  FOREIGN KEY(subject, transaction_id) REFERENCES investment_transactions(subject, request_id) ON DELETE CASCADE
);

ALTER TABLE investment_transactions ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS academy_progress (
  subject text NOT NULL,
  lesson_id text NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(subject,lesson_id)
);

CREATE TABLE IF NOT EXISTS account_admins (
  subject text PRIMARY KEY,
  granted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS finance_accounts (
  subject text NOT NULL,
  id uuid NOT NULL,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('bank','brokerage','crypto','wallet','retirement','debt')),
  PRIMARY KEY(subject,id)
);
CREATE TABLE IF NOT EXISTS finance_balance_observations (
  subject text NOT NULL,
  account_id uuid NOT NULL,
  balance_date date NOT NULL,
  cents bigint NOT NULL CHECK (cents >= 0),
  PRIMARY KEY(subject,account_id,balance_date),
  FOREIGN KEY(subject,account_id) REFERENCES finance_accounts(subject,id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS provider_monthly_usage (
  month date NOT NULL,
  provider text NOT NULL,
  requests integer NOT NULL CHECK (requests >= 0),
  reserved_microusd bigint NOT NULL CHECK (reserved_microusd >= 0),
  PRIMARY KEY(month,provider)
);

CREATE TABLE IF NOT EXISTS operating_budget_notices (
  month date NOT NULL,
  threshold integer NOT NULL CHECK (threshold IN (50,75,90,100)),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(month,threshold)
);

CREATE TABLE IF NOT EXISTS finance_credit_scores (
  subject text NOT NULL,
  bureau text NOT NULL CHECK (bureau IN ('equifax','transunion','experian')),
  model text NOT NULL CHECK (model IN ('fico','vantagescore')),
  version text NOT NULL,
  observed_on date NOT NULL,
  score integer NOT NULL CHECK (score BETWEEN 300 AND 850),
  PRIMARY KEY(subject,bureau,model,version,observed_on)
);

CREATE TABLE IF NOT EXISTS finance_debt_terms (
  subject text NOT NULL,
  account_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('card','auto','personal','student','mortgage','bnpl','other')),
  apr_bps integer NOT NULL CHECK (apr_bps BETWEEN 0 AND 10000),
  minimum_cents bigint NOT NULL CHECK (minimum_cents >= 0),
  limit_cents bigint CHECK (limit_cents > 0),
  due_day integer CHECK (due_day BETWEEN 1 AND 31),
  PRIMARY KEY(subject,account_id),
  FOREIGN KEY(subject,account_id) REFERENCES finance_accounts(subject,id) ON DELETE CASCADE
);

ALTER TABLE account_sessions ADD COLUMN IF NOT EXISTS verified_admin_email text;

CREATE TABLE IF NOT EXISTS intelligence_event_state (
  subject text NOT NULL,
  event_id text NOT NULL CHECK (event_id ~ '^[0-9a-f]{64}$'),
  is_read boolean NOT NULL DEFAULT false,
  is_saved boolean NOT NULL DEFAULT false,
  saved_event jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(subject,event_id)
);

CREATE TABLE IF NOT EXISTS finance_transactions (
  subject text NOT NULL,
  id uuid NOT NULL,
  account_id uuid NOT NULL,
  destination_id uuid,
  occurred_on date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('income','expense','transfer')),
  category text NOT NULL,
  cents bigint NOT NULL CHECK (cents > 0),
  memo text NOT NULL,
  PRIMARY KEY(subject,id),
  FOREIGN KEY(subject,account_id) REFERENCES finance_accounts(subject,id) ON DELETE CASCADE,
  FOREIGN KEY(subject,destination_id) REFERENCES finance_accounts(subject,id) ON DELETE CASCADE,
  CHECK ((kind='transfer')=(destination_id IS NOT NULL)),
  CHECK (destination_id IS DISTINCT FROM account_id)
);
CREATE INDEX IF NOT EXISTS finance_transactions_month ON finance_transactions(subject,occurred_on DESC,id);

ALTER TABLE finance_transactions ADD COLUMN IF NOT EXISTS category_override text
  CHECK (category_override IS NULL OR length(category_override) BETWEEN 1 AND 40);

ALTER TABLE account_sessions ADD COLUMN IF NOT EXISTS universe_account_id uuid;

-- SheeT ID: verified identity attributes, short-lived one-use app grants,
-- and scoped Abyss cosmetic profiles. No finance records are exposed here.
CREATE TABLE IF NOT EXISTS sheet_identity_profiles (
  subject text PRIMARY KEY,
  email text NOT NULL,
  display_name text NOT NULL,
  picture text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sheet_login_codes (
  code_hash text PRIMARY KEY,
  subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
  app text NOT NULL CHECK (app IN ('abyss','cheat')),
  challenge text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sheet_login_codes_expiry ON sheet_login_codes(expires_at);
CREATE TABLE IF NOT EXISTS sheet_abyss_sessions (
  token_hash text PRIMARY KEY,
  subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sheet_abyss_sessions_expiry ON sheet_abyss_sessions(expires_at);
CREATE TABLE IF NOT EXISTS sheet_abyss_profiles (
  subject text PRIMARY KEY REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
  ship_number integer NOT NULL CHECK (ship_number BETWEEN 1 AND 3),
  color text NOT NULL CHECK (color IN ('red','green','blue','orange','purple')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sheet_abyss_pending_rolls (
  subject text PRIMARY KEY REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
  ship_number integer NOT NULL CHECK (ship_number BETWEEN 1 AND 3),
  color text NOT NULL CHECK (color IN ('red','green','blue','orange','purple')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Browser-reported practice results are deliberately isolated from any rewards or ranking ledger.
CREATE TABLE IF NOT EXISTS sheet_abyss_practice_runs (
  id uuid PRIMARY KEY,
  subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  session_hash text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','finished','abandoned')),
  reported_score integer CHECK (reported_score BETWEEN 0 AND 20000),
  reported_level integer CHECK (reported_level BETWEEN 1 AND 6),
  reported_outcome text CHECK (reported_outcome IN ('death','timeout','completed','ended')),
  UNIQUE(subject,request_id),
  CHECK ((status='finished' AND finished_at IS NOT NULL AND reported_score IS NOT NULL AND reported_level IS NOT NULL AND reported_outcome IS NOT NULL)
    OR (status<>'finished' AND reported_score IS NULL AND reported_level IS NULL AND reported_outcome IS NULL))
);
CREATE INDEX IF NOT EXISTS sheet_abyss_practice_runs_subject_time ON sheet_abyss_practice_runs(subject,started_at DESC);

-- Server-derived runs are isolated from legacy practice scores. No wallet credit trigger.
CREATE TABLE IF NOT EXISTS sheet_abyss_authoritative_runs (
  id uuid PRIMARY KEY,
  subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
  session_hash text NOT NULL,
  rules_version text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL CHECK (status IN ('active','death','timeout','completed','abandoned')),
  private_state jsonb NOT NULL,
  server_score integer CHECK (server_score >= 0),
  server_stage integer CHECK (server_stage BETWEEN 1 AND 6),
  CHECK ((status IN ('death','timeout','completed') AND server_score IS NOT NULL AND server_stage IS NOT NULL AND finished_at IS NOT NULL)
   OR (status IN ('active','abandoned') AND server_score IS NULL AND server_stage IS NULL))
);
CREATE INDEX IF NOT EXISTS sheet_abyss_authoritative_subject_time ON sheet_abyss_authoritative_runs(subject,started_at DESC);

-- Run lifecycle lease and bounded history. Daily counters are independent of retained results.
ALTER TABLE sheet_abyss_practice_runs ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
CREATE TABLE IF NOT EXISTS sheet_abyss_run_daily_limits (
 subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 mode text NOT NULL CHECK (mode IN ('practice','authority')),
 utc_day date NOT NULL,
 starts integer NOT NULL CHECK (starts BETWEEN 1 AND 60),
 PRIMARY KEY(subject,mode,utc_day)
);
CREATE INDEX IF NOT EXISTS sheet_abyss_practice_active_seen ON sheet_abyss_practice_runs(status,last_seen_at);
CREATE INDEX IF NOT EXISTS sheet_abyss_authority_active_seen ON sheet_abyss_authoritative_runs(status,updated_at);


-- Durable collection; existing active ships are included by the profile API.
CREATE TABLE IF NOT EXISTS sheet_abyss_owned_ships (
  subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
  ship_number integer NOT NULL CHECK (ship_number BETWEEN 1 AND 3),
  color text NOT NULL CHECK (color IN ('red','green','blue','orange','purple')),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(subject,ship_number,color)
);

-- Lifetime practice best is independent of the last-ten run retention.
CREATE TABLE IF NOT EXISTS sheet_abyss_practice_bests (
 subject text PRIMARY KEY REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 best_score integer NOT NULL CHECK (best_score BETWEEN 0 AND 20000)
);

-- Durable terminal rewards survive run history pruning.
CREATE TABLE IF NOT EXISTS sheet_abyss_reward_outbox (
 run_id uuid PRIMARY KEY,
 subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 points integer NOT NULL CHECK(points>=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 credited_at timestamptz
);
CREATE INDEX IF NOT EXISTS sheet_abyss_reward_pending ON sheet_abyss_reward_outbox(subject,created_at) WHERE credited_at IS NULL;

-- A durable respin intent binds the server-selected ship to an idempotent ledger debit.
CREATE TABLE IF NOT EXISTS sheet_abyss_respin_orders (
 request_id uuid PRIMARY KEY,
 subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 ship_number integer NOT NULL CHECK(ship_number BETWEEN 1 AND 3),
 color text NOT NULL CHECK(color IN ('red','green','blue','orange','purple')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','complete','insufficient')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS sheet_abyss_one_pending_respin ON sheet_abyss_respin_orders(subject) WHERE status='pending';


ALTER TABLE sheet_abyss_respin_orders ADD COLUMN IF NOT EXISTS remove_ship_number integer;
ALTER TABLE sheet_abyss_respin_orders ADD COLUMN IF NOT EXISTS remove_color text;

-- Community statistics are derived from verified Sheet ID profiles, not sessions.
CREATE TABLE IF NOT EXISTS sheet_community_exclusions (
 subject text PRIMARY KEY REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 reason text NOT NULL CHECK(reason IN ('test','seeded','service','deleted','fraud','duplicate')),
 marked_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sheet_community_registrations (
 subject text PRIMARY KEY REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 first_registered_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sheet_community_activity (
 subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 app text NOT NULL CHECK(app IN ('portal','onda','cheat','abyss')),
 activity_day date NOT NULL,
 PRIMARY KEY(subject,app,activity_day)
);
CREATE INDEX IF NOT EXISTS sheet_community_activity_day ON sheet_community_activity(activity_day);

-- Private sweepstakes anti-abuse observations. Never exposed by public APIs.
CREATE TABLE IF NOT EXISTS sheet_community_entry_network (
 subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 campaign_id uuid NOT NULL,
 request_id uuid NOT NULL,
 ip_address inet NOT NULL,
 decision text NOT NULL CHECK(decision IN ('clear','blocked','unavailable')),
 disclosure_version text NOT NULL,
 observed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(subject,campaign_id,request_id,ip_address)
);
CREATE INDEX IF NOT EXISTS sheet_community_entry_network_observed ON sheet_community_entry_network(observed_at);

-- A shared shard bank and per-hull progress, initialized on the first settled run.
ALTER TABLE sheet_abyss_profiles ADD COLUMN IF NOT EXISTS progression jsonb;

-- Anonymous solo flights are separate from identities, SP and public scores.
CREATE TABLE IF NOT EXISTS sheet_abyss_guests (
 token_hash text PRIMARY KEY,
 state jsonb NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sheet_abyss_guest_expiry ON sheet_abyss_guests(expires_at);

-- Shared faction progress (web directive V1.6, 0.7). Additive: no existing row changes.
-- A pilot's membership is `progression.faction` on sheet_abyss_profiles. Lifetime FXP
-- per faction lives here; level and civilization type are derived, never stored.
CREATE TABLE IF NOT EXISTS sheet_abyss_faction_totals (
 faction text PRIMARY KEY CHECK(faction IN ('concord','dominion')),
 fxp bigint NOT NULL DEFAULT 0 CHECK(fxp>=0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
-- One immutable line per extracted crystal settlement. The key makes a retry a no-op.
CREATE TABLE IF NOT EXISTS sheet_abyss_faction_ledger (
 settlement_key text PRIMARY KEY,
 subject text NOT NULL REFERENCES sheet_identity_profiles(subject) ON DELETE CASCADE,
 faction text NOT NULL CHECK(faction IN ('concord','dominion')),
 kind text NOT NULL,
 stage integer NOT NULL CHECK(stage>=1),
 crystals integer NOT NULL CHECK(crystals>=1),
 fxp integer NOT NULL CHECK(fxp>=1),
 rules_version integer NOT NULL,
 earned_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sheet_abyss_faction_ledger_subject ON sheet_abyss_faction_ledger(subject,created_at DESC);
