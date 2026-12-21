-- Credits: taking a site's code costs credits, from the plan's monthly allowance first, then from extra credits that do not expire.
ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';
ALTER TABLE users ADD COLUMN extra_credits INTEGER NOT NULL DEFAULT 0;
CREATE TABLE credit_uses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  share_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  cost INTEGER NOT NULL,
  extra INTEGER NOT NULL DEFAULT 0,
  via TEXT NOT NULL
);
CREATE INDEX credit_uses_user ON credit_uses (user_id, at);
CREATE INDEX credit_uses_share ON credit_uses (user_id, share_id, at);
-- OAuth for the MCP server: clients register themselves, members approve them, tokens are kept only as hashes.
CREATE TABLE oauth_clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  redirect_uris TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE oauth_codes (
  code_hash TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE oauth_tokens (
  token_hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  client_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX oauth_tokens_user ON oauth_tokens (user_id);
