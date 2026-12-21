ALTER TABLE shares ADD COLUMN category TEXT;
CREATE INDEX shares_category ON shares (status, category);
