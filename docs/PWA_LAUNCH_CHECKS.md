# Mobile launcher and offline privacy checks

This review applies #126's launcher work to the newer Counter home and account forms on the Phase 01 candidate. Do not replace the current language, tax, account or currency code with an old branch. The site remains online-only. A network failure on ordinary navigation shows a static recovery page. Every live HTTP response passes through, including denied and unavailable pages. The worker creates no Cache Storage entries, claims clients on activation and retires only numbered KharchaSaathi caches. API requests and Firebase redirects bypass it. A waiting update can require closing old tabs first.

## Before any release

1. Run `node --test tests/pwa.test.mjs` and `python scripts/check-launcher.py` with Playwright and `CHROME_BIN` pointing to Chrome. The isolated loopback server uses simulated authentication and blocks external requests. The broader responsive suite runs separately.
2. On an approved test device, install the launcher, test the old cache upgrade, sign out, go offline and reopen with the Back button. Check account switching, password reset redirects and payment retry guidance. The worker does not clear browser history, other site storage or the back-forward cache. Verify those separately.
3. Verify the final HTTPS host and choose the application ID only after owner confirmation. Use `scripts/android-links.mjs` offline with the public Play app signing certificate fingerprint to render a review copy. A generated association file grants no access until approved and hosted. Do not send signing keys, access tokens or passwords.
4. Review distribution, privacy, account deletion, recovery and billing policies before signing an app bundle or submitting a release. No Android package, domain association, signing key or listing is created here.
