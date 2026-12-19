CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  seen_at INTEGER NOT NULL
);
CREATE TABLE identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);
CREATE TABLE downloads (
  user_id TEXT NOT NULL,
  share_id TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX downloads_user ON downloads (user_id, at);
CREATE TABLE saves (
  user_id TEXT NOT NULL,
  share_id TEXT NOT NULL,
  section INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, share_id, section)
);
CREATE INDEX saves_share ON saves (share_id);
CREATE TABLE sections (
  share_id TEXT NOT NULL,
  i INTEGER NOT NULL,
  kind TEXT NOT NULL,
  PRIMARY KEY (share_id, i)
);
CREATE INDEX sections_kind ON sections (kind, share_id);
