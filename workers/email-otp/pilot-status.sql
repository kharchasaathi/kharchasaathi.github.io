-- Aggregate only. Run against the confirmed isolated database before and
-- after an approved cleanup. Never enumerate recipients or challenge rows.
SELECT
  COUNT(CASE WHEN rate_key GLOB 'p3.pilot.*' THEN 1 END) AS sends,
  COUNT(CASE WHEN
    (rate_key IN ('p3.check.1.started', 'p3.check.1.finished') AND hits = 1)
    OR (rate_key IN ('p3.check.1.simulation.status', 'p3.check.1.delivery.status') AND hits = 200)
    THEN 1 END) AS passed,
  COUNT(CASE WHEN rate_key = 'p3.check.1.error' THEN 1 END) AS errors,
  (SELECT COUNT(*) FROM email_otp_challenges
    WHERE email GLOB 'p3.*' AND expires_at <= unixepoch() * 1000) AS expired,
  (SELECT COUNT(*) FROM email_otp_challenges
    WHERE email GLOB 'p3.*' AND expires_at > unixepoch() * 1000) AS active,
  COUNT(CASE WHEN (rate_key GLOB 'p3.ip.*' OR rate_key GLOB 'p3.mail.*')
    AND window_start <= unixepoch() * 1000 - 3600000 THEN 1 END) AS old_limits
FROM otp_rate_limits;
