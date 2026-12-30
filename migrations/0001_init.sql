-- Linis zero-login household sync schema (Cloudflare D1)
-- Apply with:
--   npx wrangler d1 execute linis-sync --file=apps/linis/migrations/0001_init.sql

CREATE TABLE IF NOT EXISTS households (
  key_hash TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_households_updated_at ON households (updated_at);
