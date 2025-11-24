CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY,
  token_in TEXT NOT NULL,
  token_out TEXT NOT NULL,
  amount_in NUMERIC NOT NULL CHECK (amount_in > 0),
  status TEXT NOT NULL,
  dex TEXT,
  executed_price NUMERIC,
  tx_hash TEXT,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);

