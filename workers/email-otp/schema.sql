CREATE TABLE IF NOT EXISTS email_otp_challenges (
  email TEXT PRIMARY KEY,
  otp_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  delivery TEXT NOT NULL,
  verified_at INTEGER,
  claimed_uid TEXT
);
CREATE TABLE IF NOT EXISTS otp_rate_limits (
  rate_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_otp_expiry ON email_otp_challenges(expires_at);
