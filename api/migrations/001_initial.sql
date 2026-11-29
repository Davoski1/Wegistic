CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('merchant', 'buyer', 'operations')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wallet_bindings (
  user_id TEXT NOT NULL REFERENCES users(id),
  address TEXT NOT NULL,
  network TEXT NOT NULL CHECK (network = 'solana-devnet'),
  verified_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, address, network),
  UNIQUE (address, network)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  merchant_user_id TEXT NOT NULL REFERENCES users(id),
  buyer_wallet TEXT NOT NULL,
  merchant_wallet TEXT NOT NULL,
  item_description TEXT NOT NULL,
  asset_mint TEXT NOT NULL,
  amount_base_units BIGINT NOT NULL CHECK (amount_base_units > 0),
  fee_base_units BIGINT NOT NULL CHECK (fee_base_units >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  proof_commitment TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN (
    'awaiting_funding', 'funding_pending', 'funded', 'in_transit',
    'proof_pending', 'settled', 'disputed', 'refunded', 'needs_review'
  )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (buyer_wallet <> merchant_wallet),
  CHECK (expires_at > created_at)
);

CREATE TABLE IF NOT EXISTS transaction_attempts (
  id UUID PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  operation TEXT NOT NULL CHECK (operation IN ('fund', 'release', 'refund', 'resolve')),
  status TEXT NOT NULL CHECK (status IN (
    'prepared', 'awaiting_signature', 'submitted', 'pending_confirmation',
    'confirmed', 'failed', 'expired', 'replaced', 'needs_review'
  )),
  transaction_signature TEXT,
  failure_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (transaction_signature)
);

CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  opened_by TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'under_review', 'release', 'refund')),
  resolution_note TEXT,
  resolved_by TEXT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS order_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  actor_user_id TEXT REFERENCES users(id),
  event_type TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION prevent_order_event_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'order_events is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS order_events_immutable ON order_events;
CREATE TRIGGER order_events_immutable
  BEFORE UPDATE OR DELETE ON order_events
  FOR EACH ROW EXECUTE FUNCTION prevent_order_event_mutation();

CREATE TABLE IF NOT EXISTS idempotency_records (
  actor_user_id TEXT NOT NULL REFERENCES users(id),
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response_status INTEGER NOT NULL,
  response_body JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS outbox (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_state_updated_idx ON orders(state, updated_at);
CREATE INDEX IF NOT EXISTS attempts_pending_idx ON transaction_attempts(status, updated_at);
CREATE INDEX IF NOT EXISTS outbox_pending_idx ON outbox(available_at) WHERE processed_at IS NULL;
