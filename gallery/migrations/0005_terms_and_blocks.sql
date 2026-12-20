ALTER TABLE shares ADD COLUMN terms_at INTEGER;
CREATE TABLE blocked_domains (
  domain TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
