-- Read on the isolated staging database only. Keep the original delivery count.
SELECT MAX(CASE WHEN rate_key='p3.private.1.ordinary' THEN hits END) AS ordinary,
  MAX(CASE WHEN rate_key='p3.private.1.denied' THEN hits END) AS denied,
  MAX(CASE WHEN rate_key='p3.private.1.privateCall' THEN hits END) AS authorized,
  MAX(CASE WHEN rate_key='p3.private.1.done' THEN hits END) AS done,
  COUNT(CASE WHEN rate_key GLOB 'p3.pilot.*' THEN 1 END) AS sends,
  COUNT(CASE WHEN rate_key GLOB 'p3.check.*' THEN 1 END) AS flags,
  (SELECT COUNT(*) FROM email_otp_challenges) AS active
FROM otp_rate_limits;
