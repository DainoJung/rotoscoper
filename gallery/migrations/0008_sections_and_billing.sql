-- Code is taken by the section (section >= 0) or the whole site (section -1).
ALTER TABLE credit_uses ADD COLUMN section INTEGER NOT NULL DEFAULT -1;
-- A paid plan comes from a Stripe subscription; seats multiply a Team plan's monthly credits.
ALTER TABLE users ADD COLUMN seats INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN stripe_customer TEXT;
ALTER TABLE users ADD COLUMN stripe_subscription TEXT;
CREATE INDEX users_stripe_customer ON users (stripe_customer);
CREATE TABLE stripe_events (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
