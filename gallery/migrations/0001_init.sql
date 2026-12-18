CREATE TABLE shares (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER,
  ip_hash TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  domain TEXT NOT NULL,
  manifest TEXT NOT NULL,
  files TEXT NOT NULL
);
CREATE INDEX shares_status ON shares (status, created_at);
CREATE INDEX shares_ip ON shares (ip_hash, created_at);
CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  share_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  ip_hash TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX reports_open ON reports (done, created_at);
