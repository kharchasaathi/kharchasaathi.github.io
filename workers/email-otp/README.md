# Phase 03 email verification

This continues the earlier work in #103 and #142 on the current Spark sign-up flow. Both the website switch in `js/email-code.js` and the Worker setting in `wrangler.toml` are off. No public route or schedule is provisioned by the repository.

## Account and delivery flow

1. Firebase creates the password user. An unverified user stays on the verification page. Do not create a second UID after a timeout. A user who already has a Firebase link can finish with that link.
2. With both gates enabled, the browser uses the signed-in user's fresh Firebase ID token. It sends an empty JSON object to `POST /api/email-otp/send` or just the six-character `otp` field to `POST /api/email-otp/verify`. No email, UID, token or code is accepted in a URL. Requests have to come from the apex origin.
3. Check the Firebase token signature, project, password sign-in, account status, email and token revocation time on both requests. Derive the delivery address from the active account. A client cannot select a recipient or an identity to update.
4. D1 stores keyed digests of the address, UID, IP and code, with a unique generation per send. Group Gmail aliases only for throttling. Reserve each send before calling Brevo. The time limits are 60 seconds between sends to one address, three sends per mailbox and twenty authenticated send requests per IP over a rolling hour. Failure still consumes a slot. An old delivery completion cannot restore a superseded code.
5. A single guarded D1 update consumes the code. It expires after five minutes or five attempts. After consumption, only the server can request and apply the Firebase email verification action. Neither the action link nor OAuth credentials go back to the browser. A failure after consumption requires another verification or a fresh code.
6. Reload the Firebase account and require matching fresh verified claims before moving to the dashboard. Keep trial start and authorization in the existing protected application. No OTP path edits a profile, claim, admin list, subscription, ledger or Firestore rule.

## Reproduce tests

At the repository root, run `node scripts/validate-otp-signup.mjs` with Node 22.13 or later and `python3 workers/email-otp/test/iam_setup_test.py`. The Worker tests use in-memory SQLite and dynamically generated signing keys. The IAM helper tests use simulated CLI results only.

With the root dependencies and Firebase CLI installed, set `KS_AUTH_EMULATOR=1` on the same Node command. The demo Auth emulator issues a real local action, verifies replay rejection and checks the SDK's fresh claims. It never sends an email to a real inbox. In CI the existing business validation job also runs this test. The Chrome job intercepts all provider requests, evaluates the opt-in client on a synthetic site at five widths, and checks both code and link paths. It leaves the production switches off.

## Private delivery check

Use only the isolated staging Worker and `ks-email-otp-isolated` with the reviewed schema, no custom domain, no workers.dev or public preview and no Firebase credential. The private entry point is distinct from the application. Generate its exact source with `node workers/email-otp/bundle-probe.mjs`. It rejects every HTTP request. Never put the probe on a live route.

The private environment has encrypted `OTP_HASH_SECRET`, `BREVO_API_KEY` and `TEST_RECIPIENT`, and the verified sender in `EMAIL_FROM`. Leave `OTP_MODE` unset for the probe. Only the approved test alias is eligible. Do not include the recipient or any secret in a commit, a log, or a ticket. The test key must expire and must never be reused in production.

For an approved one-time run, stop the temporary trigger as soon as the terminal result is available. The first invocation reserves `p3.check.1.started` before any send. Other invocations do no additional delivery work. Partial failure needs review, never delete or reset the lock to retry. There is an independent ceiling of three outbound attempts across the private probe and the pilot in this database. No automatic retry. Read only the test flags with

```sql
SELECT rate_key, hits
FROM otp_rate_limits
WHERE rate_key GLOB 'p3.check.1.*'
ORDER BY rate_key;
```

The simulation uses a synthetic address and controlled timestamps. Delivery uses exactly one Brevo request if the simulation passes. A status of 200 and all check flags equal to 1 indicate provider acceptance and a successful server-side challenge test. Check the mailbox independently. No person enters a code in this probe and it cannot verify any Firebase account.

## Separate Google Cloud gate

Use [Google Cloud IAM roles](https://console.cloud.google.com/iam-admin/roles?project=kharchasaathi-main) with the project owner. The only approved custom permission is `firebaseauth.users.sendEmail` for a new project-only role. [The project endpoint](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/sendOobCode) also supports password reset links. Protect the principal accordingly. Never grant Editor, Firebase Admin, user update or token creator permissions as a substitute.

### Check the existing pilot

The owner has already created the role and service account in the console. Do not run the creation commands again. The Service accounts list shows status and keys. To confirm the project role, open [project IAM](https://console.cloud.google.com/iam-admin/iam?project=kharchasaathi-main), locate the exact service account principal, and check for only **KS email verification**. A notice about an existing principal does not identify its role.

From a reviewed checkout in an authenticated owner shell, the following optional check makes read-only requests. It does not change a policy or issue credentials.

```sh
python3 workers/email-otp/iam-setup.py --verify
```

This checks the active project, role contents, enabled account, one unconditional direct project grant, no direct grants on the account itself and no user-managed keys. A failure means the check is incomplete or the configuration differs. Inspect the failing step without adding another role. Review inherited permissions and group memberships separately. A passing result does not verify email delivery or an end-to-end Firebase login.

### Initial setup only

Only for a separately approved, empty setup, the first command checks for collisions and the second creates new resources if those checks pass.

```sh
python3 workers/email-otp/iam-setup.py
python3 workers/email-otp/iam-setup.py --apply
```

The helper does not generate a key. Stop and inspect any existing role, key, policy or partial deployment. Check inherited permissions and service-account impersonation access separately. Only after secure credential transfer is available, provision the dedicated credential as a Worker secret, with the matching Firebase public web key, exact project and pilot recipient. Never use a downloaded administrator credential, paste credentials into chat, or expose secrets to the website.

## Release and recovery

After an end-to-end approved pilot, review the origin, logs, expiration, rate-limit behavior, loss of connectivity and recovery link. Require owner approval before any website activation or change to public routing. The application entry point is `src/index.js`. In pilot mode the server requires the exact test address. Live mode rejects a staging recipient binding. Production requires its own isolated bindings, an independently approved credential and its own retention schedule. The cleanup handler affects expired Phase 03 entries only and leaves test locks intact.

To stop new code sends, turn the client feature off and disable the Worker route or set its mode to off. Keep the Firebase link flow. Do not restore an earlier unauthenticated sender, change billing or reset accounts. Disable an unused test key after the pilot or let it expire on its configured date.
