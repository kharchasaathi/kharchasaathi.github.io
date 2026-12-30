-- Read only. Verify the new database ID independently before checking its state.
-- An unused deployment has 8, 3, 1, 0, 0, 0. This query never grants delivery.
SELECT (SELECT COUNT(*) FROM pragma_table_info('email_otp_challenges')) AS challenge_columns,
  (SELECT COUNT(*) FROM pragma_table_info('otp_rate_limits')) AS limit_columns,
  (SELECT COUNT(*) FROM pragma_index_info('idx_email_otp_expiry') WHERE name='expires_at') AS expiry_index,
  (SELECT COUNT(*) FROM email_otp_challenges) AS challenges,
  (SELECT COUNT(*) FROM otp_rate_limits) AS limits,
  (SELECT COUNT(*) FROM otp_rate_limits WHERE rate_key='p3.live.dispatch') AS enabled;
