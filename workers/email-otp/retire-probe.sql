-- One-time retention for the 29 December private probe in ks-email-otp-isolated only.
-- First check pilot-status.sql, verify the D1 target and save a Time Travel bookmark.
-- Expected counts before 1/4/0/2/0/24. After 1/4/0/0/0/0. No mail trigger.
DELETE FROM email_otp_challenges
WHERE email GLOB 'p3.*' AND delivery='accepted' AND created_at>=unixepoch('2026-12-29')*1000 AND expires_at<unixepoch('2026-12-30')*1000 AND expires_at<=unixepoch()*1000
  AND (SELECT COUNT(*) FROM email_otp_challenges WHERE email GLOB 'p3.*')=2
  AND (SELECT COUNT(*) FROM email_otp_challenges WHERE email GLOB 'p3.*' AND delivery='accepted' AND created_at>=unixepoch('2026-12-29')*1000 AND expires_at<unixepoch('2026-12-30')*1000 AND expires_at<=unixepoch()*1000)=2
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE (rate_key GLOB 'p3.ip.*' OR rate_key GLOB 'p3.mail.*') AND window_start>=unixepoch('2026-12-29')*1000 AND window_start<unixepoch('2026-12-30')*1000 AND window_start<=unixepoch()*1000-3600000)=24
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.check.1.*')=16
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.check.1.*' AND hits=CASE WHEN rate_key IN ('p3.check.1.simulation.status','p3.check.1.delivery.status') THEN 200 ELSE 1 END)=16
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key IN ('p3.check.1.started','p3.check.1.finished','p3.check.1.simulation.status','p3.check.1.delivery.status'))=4
  AND NOT EXISTS (SELECT 1 FROM otp_rate_limits WHERE rate_key='p3.check.1.error')
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.pilot.*')=1
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.pilot.*' AND hits=1)=1;

DELETE FROM otp_rate_limits
WHERE (rate_key GLOB 'p3.ip.*' OR rate_key GLOB 'p3.mail.*') AND window_start>=unixepoch('2026-12-29')*1000 AND window_start<unixepoch('2026-12-30')*1000 AND window_start<=unixepoch()*1000-3600000
  AND NOT EXISTS (SELECT 1 FROM email_otp_challenges WHERE email GLOB 'p3.*')
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE (rate_key GLOB 'p3.ip.*' OR rate_key GLOB 'p3.mail.*') AND window_start>=unixepoch('2026-12-29')*1000 AND window_start<unixepoch('2026-12-30')*1000 AND window_start<=unixepoch()*1000-3600000)=24
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.check.1.*')=16
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.check.1.*' AND hits=CASE WHEN rate_key IN ('p3.check.1.simulation.status','p3.check.1.delivery.status') THEN 200 ELSE 1 END)=16
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key IN ('p3.check.1.started','p3.check.1.finished','p3.check.1.simulation.status','p3.check.1.delivery.status'))=4
  AND NOT EXISTS (SELECT 1 FROM otp_rate_limits WHERE rate_key='p3.check.1.error')
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.pilot.*')=1
  AND (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key GLOB 'p3.pilot.*' AND hits=1)=1;
