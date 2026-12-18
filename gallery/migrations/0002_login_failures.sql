CREATE TABLE login_failures (
  ip_hash TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX login_failures_ip ON login_failures (ip_hash, at);
