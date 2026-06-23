-- D1 schema for the Velo open-tracking server.
CREATE TABLE IF NOT EXISTS opens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL,
  opened_at INTEGER NOT NULL,
  ip TEXT,
  country TEXT,
  city TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_opens_token ON opens(token);
