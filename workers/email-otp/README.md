# Phase 03 email verification

This continues the earlier work in #103 and #142 on the current Spark sign-up flow. Both the website switch in `js/email-code.js` and the Worker setting in `wrangler.toml` are off. No public route or schedule is provisioned by the repository.

## Account and delivery flow

1. Firebase creates the password user. An unverified user stays on the verification page. Do not create a second UID after a timeout. A user who already has a Firebase link can finish with that link.
2. With both gates enabled, the browser uses the signed-in user's fresh Firebase ID token. It sends an empty JSON object to `POST /api/email-otp/send` or just the six-character `otp` field to `POST /api/email-otp/verify`. No email, UID, token or code is accepted in a URL. Requests have to come from the apex origin.
3. Check the Firebase token signature, project, password sign-in, account status, email and token revocation time on both requests. Derive the delivery address from the active account. A client cannot select a recipient or an identity to update.
4. D1 stores keyed digests of the address, UID, IP and code, with a unique generation per send. Group Gmail aliases only for throttling. Reserve each send before calling Brevo. The time limits are 60 seconds between sends to one address, three sends per mailbox and twenty authenticated send requests per IP over a rolling hour. Failure still consumes a slot. An old delivery completion cannot restore a superseded code.
5. A single guarded D1 update consumes the code. It expires after five minutes or five attempts. After consumption, only the server can request and apply the Firebase email verification action. Neither the action link nor OAuth credentials go back to the browser.
6. Reload the Firebase account and require matching fresh verified claims before moving to the dashboard. After a lost reply or a server error, check once without resubmitting the code. If the account is still unverified, offer an email link or a new code. Keep trial start and authorization in the existing protected application. No OTP path edits a profile, claim, admin list, subscription, ledger or Firestore rule.

The pilot checks the original delivery evidence before sending, consuming a code or cleaning up. A missing completion marker, an unsuccessful status, an error marker or a missing attempt record stops the operation. A full three-attempt budget still permits verification of the final code. Live mode rejects databases with probe or pilot markers. These checks cannot distinguish an exact database copy from the original. Always verify the binding ID independently. A request during cooldown consumes one authenticated IP request and no additional mailbox send. Scheduled cleanup retains the pilot evidence and current limits.

## Reproduce tests

At the repository root, run `node scripts/validate-otp-signup.mjs` with Node 22.13 or later and `python3 workers/email-otp/test/iam_setup_test.py`. The Worker tests use in-memory SQLite and dynamically generated signing keys. Use Python 3.11 or newer for the IAM helper tests. They parse the sample configuration and simulate CLI results without credentials.

With the root dependencies and Firebase CLI installed, set `KS_AUTH_EMULATOR=1` on the same Node command. The demo Auth emulator checks replay rejection and the SDK's fresh claims. A second demo user exercises the Worker send and verify handlers, a wrong code, two simultaneous submissions and a replay. The test uses local SQLite, an ephemeral test signer, a simulated Brevo response and a simulated Google binding. Only the loopback Auth emulator handles account lookups and applies the action. The CI entry point suppresses raw emulator output because the CLI prints action links. Run the same checks locally to investigate failures. Keep raw output private. The local Wrangler harness in CI checks the private Service binding and the disabled default entry point. The Auth tests also cover password reset and sign-in with a simulated Google provider. The Chrome job intercepts all provider requests, evaluates the opt-in client on a synthetic site at five widths, and checks both code and link paths. It leaves the production switches off.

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

### Retention check

After confirming the isolated D1 ID, run only the aggregate [pilot status query](pilot-status.sql) to check readiness. It reads the number of outbound attempts, four start/status/finish markers, errors, expired challenges, unexpired challenges and old rate records. The unexpired count includes consumed entries that have time left. These counts do not establish Firebase verification.

Compare the counts before and after approved cleanup. No one should be using the pilot during the comparison. Allow for entries that expire between samples. The local rehearsal uses the original probe and a simulated clock, then invokes the application cleanup twice. The start lock, result flags and outbound count must survive. Repeating a trigger must not send more email. Never re-enable the old delivery trigger for cleanup. No schedule is installed by this query or the rehearsal.

The [29 December maintenance SQL](retire-probe.sql) was applied once on 30 December in the isolated D1 console after checking the counts and getting a recovery bookmark. Both expired challenges and all 24 expired rate entries were removed. The final counts were one outbound attempt, four passing markers, no errors, no challenges and no stale limits. All 16 probe flags survived. This file is historical evidence. Do not rerun it or add a trigger to the old delivery probe.

### Private connectivity and release isolation on 30 December

The one-time [connectivity check](src/private-connection.js) has finished. Do not reschedule it. It tested [Cloudflare loopback Service bindings](https://developers.cloudflare.com/workers/runtime-apis/context/#ctxexports) on the deployed staging Worker. Its default handler always rejects HTTP. Its named entry received a trusted ticket only on the third internal call. The module makes no provider calls and grants no Firebase access. The remote operator and the actual account verifier still need their own checks.

- On the isolated staging database, [private-status.sql](private-status.sql) returned 403, 403, 204, 1, 1, 16 and 0. Those columns are ordinary status, denied status, authorized status, completion, delivery attempts, original flags and challenge rows. The owner dashboard confirmed a successful event, removal of the temporary schedule and restoration to the original version at full traffic. Neither the probe nor this one-off module belongs on a production route.
- On the new live database, [live-status.sql](live-status.sql) returned 8, 3, 1, 0, 0 and 0 before activation. Verify the database ID against the dashboard before binding. A name or aggregate alone cannot distinguish a copy. Keep this database unbound until the real account test passes. Do not import pilot data. Live mode refuses any probe, pilot or private check records, including at the last step of quota reservation.

## Separate Google Cloud gate

Use [Google Cloud IAM roles](https://console.cloud.google.com/iam-admin/roles?project=kharchasaathi-main) with the project owner. The only approved custom permission is `firebaseauth.users.sendEmail` for a new project-only role. [The project endpoint](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/sendOobCode) also supports password reset links. Protect the principal accordingly. Never grant Editor, Firebase Admin, user update or token creator permissions as a substitute.

### Check the existing pilot

The owner has already created the role and service account in the console. The owner’s [project IAM](https://console.cloud.google.com/iam-admin/iam?project=kharchasaathi-main) view shows only **KS email verification** for the dedicated account. The Service accounts page showed it enabled with no keys. Do not run the creation commands again.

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

The helper does not generate a key. Stop and inspect any existing role, key, policy or partial deployment. Check inherited permissions and service-account impersonation access separately.

### Private Worker federation

Use [Cloudflare's Google Cloud binding](https://developers.cloudflare.com/workers/configuration/federated-credentials/google-cloud/) with [service account impersonation](https://developers.cloudflare.com/workers/configuration/federated-credentials/google-cloud/#service-account-impersonation). Keep Google service account keys out of the browser, Worker, repository and CI. The handler rejects legacy JSON credentials and mixed pilot/live bindings. Only the exact email verification action is sent through the pilot binding. Firebase lookups and application of the action use the same public Firebase web API as ordinary clients. The one-shot delivery probe cannot use a Google binding.

1. Keep the existing Firebase Spark and Workers Free plans. Stop on any request to link a billing account, upgrade, enable paid features or grant wider access. Review the current terms and available quotas before remote use. Enabled APIs alone do not establish that federation will work.
2. Before creating trust, run `python3 workers/email-otp/iam-setup.py --check-services` from the reviewed revision in an owner shell. It checks enabled services, availability of the pool name (including deleted entries) and the existing principal. It never enables APIs or changes permissions. A collision requires review. Leave the separate GitHub deployment pool untouched.
3. Obtain the [permanent Worker ID](https://developers.cloudflare.com/workers/configuration/federated-credentials/oidc-identity/#worker-id) from an authenticated lookup of `kharchasaathi-email-otp-staging` in the intended Cloudflare account. Inspect the returned name and ID together. The version, deployment, database and account IDs cannot replace the Worker ID. Recreating the Worker changes its ID. Do not publish account identifiers, authentication tokens or API responses.
4. Use only a dedicated global federation pool and a single OIDC provider. The table below gives the entire trust configuration. Derive `PROJECT_NUMBER` with `gcloud projects describe kharchasaathi-main --format='value(projectNumber)'`. Replace the uppercase placeholders with verified IDs. Grant the one federated subject access only on the named service account. Never grant roles to the entire pool or give the Worker project-level roles.

| Setting | Required value |
| --- | --- |
| Project | `kharchasaathi-main` |
| Global pool and provider | `ks-otp-staging` and `cloudflare-otp` |
| Issuer | `https://oidc.cloudflare.com/accounts/ACCOUNT_ID/federated` |
| Audiences and discovery | Provider default audience, standard issuer discovery, no uploaded keys or alternate issuers |
| Mapping | `google.subject=assertion.sub` |
| Condition | `assertion.sub == 'worker:WORKER_ID' && assertion.execution == 'deployed'` |
| Service account | `ks-otp-verifier@kharchasaathi-main.iam.gserviceaccount.com` |
| Sole direct role on that account | `roles/iam.workloadIdentityUser` |
| Sole direct member | `principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/ks-otp-staging/subject/worker:WORKER_ID` |

After the provider is created and **before** granting impersonation, check the issuer, deployed-only condition, pool membership and absence of existing delegation. Put only the verified non-secret identifiers in local shell variables. Stop if any check fails.

```sh
python3 workers/email-otp/iam-setup.py --check-provider "$ACCOUNT_ID" "$WORKER_ID"
```

After the exact service account binding in the table has been granted, run the second read-only check.

```sh
python3 workers/email-otp/iam-setup.py --verify-federation "$ACCOUNT_ID" "$WORKER_ID"
```

This checks the Google policy against the supplied IDs, including inactive providers, service account keys, unexpected delegation and direct project grants to the pilot pool. Independently confirm the Worker name and ID in Cloudflare. The check cannot certify inherited permissions, token exchange or Firebase access.

Use the commented `OTP_GOOGLE_PILOT` example in [wrangler.toml](wrangler.toml) only in a private staging configuration. Keep the exact Identity Toolkit scope, project number, isolated D1 binding and existing encrypted pilot settings. Supply the matching Firebase web API key privately. No subject, custom audience, Preview, public route, schedule or live binding is approved. The checked-in example remains off. A deployment principal can change the code running with the service account’s privileges. Limit it to this single Worker and revoke temporary deployment access promptly.

### Check the private configuration offline

The Google policy check has already been completed for the current pilot. Do not provision a new principal or repeat the probe. The dashboard binding catalogue did not offer the Google binding on 30 December. Before any authorized deployment, compare a private copy of the Wrangler TOML with independently verified identifiers. Keep the copy outside version control in a private working directory containing the reviewed `src/` tree. Use Python 3.11 or newer.

1. Start with the checked-in `wrangler.toml`. Set the top-level `account_id`, the approved isolated `database_id` and the project number in the uncommented Google binding example. Keep mode off. Add a separate `[observability]` table with `enabled = false`. Keep all secrets in encrypted Worker settings.
2. Match the account, project number and D1 ID to the consoles independently. Pass these identifiers to the offline check. No API token is needed.

```sh
python3 workers/email-otp/iam-setup.py --check-worker-config \
  "$PRIVATE_TOML" "$ACCOUNT_ID" "$PROJECT_NUMBER" "$D1_ID"
```

3. For a separately approved pilot file with `OTP_MODE = "pilot"`, append `--expect-pilot` to the comparison. The checker rejects all other keys, including extra bindings, routes, alternate environments and build commands. It reads only the TOML. It cannot check the deployed identity, source files, existing schedules, environment overrides, retained secret values or runtime logs. Review these separately. A passing comparison makes no changes and grants no approval.

An [Editor for a single Worker](https://developers.cloudflare.com/workers/authorization/workers/#bindings) can deploy code with bindings. This can give the code access to resources even without a token for direct access to them. Keep deployment credentials temporary and private. Do not add R2, KV or additional storage. Verify the private invocation path, access policy and logging before use. A deployed test needs a fresh Firebase token for the approved account. Check the existing D1 attempt counter before any send. Preserve the shared ceiling, including the completed probe.

## Owner terminal for the private pilot

The website only offers email verification. See the [current channel decision](../../docs/OTP_AUTHENTICATION_DESIGN.md). The named `EmailPilot` entry point can be reached with a [Service binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/). Its ordinary HTTP entry always answers 403. Only this private configuration accepts the signed-in user's no-send preflight. The dedicated Google permission is exercised only after a correct code. An authenticated preflight cannot establish a successful token exchange.

Use the exact reviewed revision from the repository in a clean owner-controlled terminal with Node 22.13 or newer, Python 3.11 or newer and the Google CLI. Install the root dependencies before entering any credential. Do not install packages with credentials in the environment.

```sh
npm install --ignore-scripts --no-audit --no-fund
python3 workers/email-otp/private-stage.py
```

The default uses fixture IDs and runs Wrangler only with `--dry-run`. It makes no deploy request. The local binding harness also runs without Cloudflare credentials.

```sh
node workers/email-otp/test/binding-harness.mjs
```

After separate authorization, check the dashboard, credentials, domain and schedules before running the following in the same private terminal. Use only a short-lived Editor token for the exact staging Worker, valid for at most 24 hours, and the isolated database ID from D1. Type them only at the hidden prompts. Never put credentials or codes in chat, shell commands, source control or screenshots. Do not authorize broader access if remote Service bindings or metadata reads are unavailable with this role.

On a phone, use the Cloudflare dashboard and the terminal in tabs on the same device. After returning to the terminal for either hidden field, **press Enter once without pasting**. Continue only if the same prompt appears on a fresh line.

- At `KS_D1_READY` supply the UUID for the isolated database. At `KS_TOKEN_READY` supply only a current [account API token](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/) for the specified staging Worker. A blank line repeats either prompt. Malformed values, including dashboard URLs, are rejected locally. Format checks cannot prove permissions. Check scope and expiration before using the token.
- Stop at a shell prompt such as `$`, a welcome screen or `KS_INPUT_CLOSED`. A disconnected script cannot protect text typed in a new shell. If a token was entered as a command, invalidate it in Cloudflare immediately. Never send terminal history or a screenshot of the credential. A [roll](https://developers.cloudflare.com/fundamentals/api/how-to/roll-token/) invalidates the previous value. Copy the new value only on the device running the pilot.
- Ctrl+C stops input. If the terminal disconnects after deployment or account creation, confirm the remote state before any recovery. Never repeat enrollment or sending on an uncertain result.

### Private connection results

The session name and Service target must both be the staging Worker. The pinned version of [Wrangler passes the configured name](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.177.0/packages/wrangler/src/api/remoteBindings/index.ts) to the [Worker-scoped session request](https://github.com/cloudflare/workers-sdk/blob/wrangler%404.177.0/packages/remote-bindings/src/utils/create-worker-preview.ts). A different local name would require a different scope. Keep the [individual Worker role](https://developers.cloudflare.com/workers/authorization/) unchanged. CI directs a test client with dummy credentials to a local HTTP server. It checks the requested Worker and simulates an authorization denial. This cannot prove a live connection.

The 31 December owner run passed the four metadata reads and stopped with `KS_STOP_REMOTE_SESSION`. The staging editor separately returned a 302 to Cloudflare Access. The editor did not prove which exception occurred in that shell. [Wrangler requires Access authentication](https://developers.cloudflare.com/workers/local-development/#connect-to-access-protected-workers) when a remote binding is protected. The prior client passed closed input and output streams and set CI, which prevents interactive Access login. The local test now simulates this redirect through the pinned Wrangler client.

#### Google account in Cloud Shell

Seeing the project in the prompt does not establish an active Google account. A later owner run on `c45d52c1` stopped at the initial project read, before any D1 or Cloudflare input. In the private terminal run `gcloud auth list` to inspect the [signed-in accounts](https://docs.cloud.google.com/sdk/gcloud/reference/auth/list). Keep this list private. If Google opens [Authorize Cloud Shell](https://docs.cloud.google.com/shell/docs/auth), verify the intended Google account before authorizing the session.

- An active authorized account continues directly to the Google trust checks.
- Only if the first project read reports no selected account, the helper checks the credentialed list. At `KS_GOOGLE_ACCOUNT` enter the **email of the signed-in project owner**, hidden in the terminal. Empty input or an unlisted email stops. Never enter a password, token or code here. The explicit choice applies [only to the Google reads in this process](https://docs.cloud.google.com/sdk/docs/properties#setting_properties_using_environment_variables). The helper restores the environment before Cloudflare access. It never changes the default account, creates credentials or grants permissions.
- `KS_STOP_GOOGLE_AUTHORIZE` means no credentialed account was found. Use Activate Cloud Shell in the Google Cloud console with the correct owner account. Approve the official dialog and check access using `gcloud projects describe kharchasaathi-main --format='value(projectId)'`. A new VM may need a fresh checkout. `KS_STOP_GOOGLE_ACCOUNT_LIST` means the list could not be checked. `KS_STOP_GOOGLE_ACCOUNT` means selection stopped. `KS_STOP_GOOGLE_READ` means a Google read failed. Never switch accounts to work around a denial or enable a new service.
- After an early Google stop, if the reviewed checkout and dependencies are still present, run `python3 workers/email-otp/private-stage.py enroll` there for the first authorized test. Do not create another account or resend after an uncertain result.

#### Cloud Shell login

1. Use only a private, interactive Cloud Shell session. Before asking for the database ID or token the launcher checks a temporary [cloudflared Linux build](https://github.com/cloudflare/cloudflared/releases/tag/2026.12.2) against the pinned size and SHA-256. No system install. On a desktop use the official client and your normal browser.
2. After `KS_STAGING_METADATA_OK`, wait. **Only on `KS_ACCESS_LOGIN`**, open [Cloud Shell Web Preview](https://docs.cloud.google.com/shell/docs/using-web-preview) on port 8080 in the same Google session. Tap **Continue to Cloudflare Access**, check the destination and sign in as the authorized member on Cloudflare. Return to the original terminal. Do not share the link, screenshot, browser history or login response. Never paste cookies or Access credentials. No credentials are entered on the preview page.
3. The browser opener temporarily listens on loopback only. It serves a single confirmation button and permits one empty form submission for the exact staging Access login created by cloudflared. It accepts no destination from the browser, proxies no Worker traffic and accepts no login callback. The button expires after 150 seconds or when the login process ends. Google Web Preview is restricted to your Google account. The Worker URL and its preview URLs stay disabled. Only the operator client gets real TTY input and output. Deploy, rollback and CI stay non-interactive. The client cache is in a private temporary directory removed after the run.
4. If the policy does not accept a member login, stop. Do not create a service token, disable Access, register a new domain or widen the Editor role. Wait for `KS_CLOSED_STAGING_READY` and the existing explicit confirmation before any deployment. Never paste credentials at the shell prompt.

| Terminal status | Meaning |
| --- | --- |
| `KS_STAGING_METADATA_OK` | The Worker identity, public URL flags, observability, schedules, version and bindings matched. A remote Service call must still succeed. |
| `KS_CLOSED_STAGING_READY` | The private call returned the expected 403 and closed body. A deployment still needs explicit confirmation. |
| `KS_STOP_…` | Record only this short code. HTTP codes identify the read that failed. `ROLLOUT`, `VERSION`, `BINDINGS`, `D1_BINDING` and `SENDER` indicate configuration checks. `REMOTE_AUTH` means Wrangler reported an authorization error opening its session. `REMOTE_SESSION`, `SERVICE_BINDING`, `SERVICE_FETCH` and `CLOSED_RESPONSE` separate session setup from the subsequent call. Never enable public access or broaden permissions to retry. |
| `KS_STOP_ACCESS_SETUP` or `KS_STOP_ACCESS_TERMINAL` | Browser preparation or terminal checks failed before login. Never install an unverified binary. |
| `KS_STOP_ACCESS_REQUIRED`, `KS_STOP_ACCESS_TOOL`, `KS_STOP_ACCESS_LOGIN` | Interactive Access unavailable, cloudflared unavailable, or login unsuccessful. These differ from an API token denial. |
| `KS_STOP_LOCAL_RUNTIME`, `KS_STOP_REMOTE_NETWORK`, `KS_STOP_REMOTE_SUBDOMAIN`, `KS_STOP_REMOTE_API`, `KS_STOP_REMOTE_UPLOAD`, `KS_STOP_REMOTE_PREVIEW` | The client identified a runtime, connectivity, subdomain, API, upload or session initialization problem respectively. Share only the code. |
| `KS_INPUT_CLOSED` | The helper has exited. This appears after success, cancellation and failure. Do not paste anything sensitive. Revoke temporary access. |

If a deployment or restore review marker appeared, check the active version first, even if a later diagnostic mentions another step. A missing result does not establish rollback.

```sh
python3 workers/email-otp/private-stage.py check
```

This checks existing resources and makes an authenticated call via [Wrangler’s remote binding support](https://developers.cloudflare.com/workers/wrangler/api/#getplatformproxy) to the current closed default entry. A 403 with the expected closed response must be returned. No email is sent. A denied remote session or unexpected metadata stops the procedure. The isolated D1 count and absence of custom domains and zone routes must also be verified in the dashboard.

Both `enroll` and `pilot` include the same preflight. A separate `check` run is optional.

- For the first authorized test where the approved mailbox has no Firebase account, use `enroll`. The operator must approve creating one Firebase Auth password user. It remains in Auth after rollback. No shop, trial, profile or Firestore data is initialized.
- If the approved account already exists and is unverified, use `pilot`. This path only signs in. If an email has already been delivered, use `resume` to avoid a second send.
- Neither `check` nor the default offline action can create an account.

Start from an approved commit in a fresh owner-controlled checkout. Use [standalone Cloud Shell](https://shell.cloud.google.com/?ephemeral=true) with the intended Google account. For the authenticated test, avoid a repository launch link. [Google documents](https://docs.cloud.google.com/shell/docs/open-in-cloud-shell) that non-allowlisted repositories open without the owner's Google credentials. An [offline example](https://shell.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https%3A%2F%2Fgithub.com%2Fkharchasaathi%2Fkharchasaathi.github.io.git&cloudshell_git_branch=feat%2Fphase03-email-verification&cloudshell_print=workers%2Femail-otp%2Fcloud-shell.txt&ephemeral=true) can still be used for a build without authentication.

In the standalone terminal use the reviewed full commit from the PR evidence instead of `REVIEWED_COMMIT`. The command stops if the branch advances. Under no circumstances put credentials in the command.

```sh
d=$(mktemp -d) &&
git clone -q --depth 1 --branch feat/phase03-email-verification https://github.com/kharchasaathi/kharchasaathi.github.io.git "$d" &&
cd "$d" && test "$(git rev-parse HEAD)" = "REVIEWED_COMMIT" &&
bash workers/email-otp/owner-pilot.sh enroll
```

The launcher installs root dependencies without running installation scripts. Its default action is an offline build. With dependencies already installed, use `python3 workers/email-otp/private-stage.py enroll` for first use or `python3 workers/email-otp/private-stage.py pilot` for an existing account. If Google requests access, confirm the intended account before [authorizing the session](https://docs.cloud.google.com/shell/docs/auth). Never authorize an unexpected application.

1. Compare domain, schedule, routing and isolated D1 evidence. Stop on any mismatch, request to upgrade or request for broader credentials. At the deployment confirmation, Enter alone cancels. Typing `PILOT` authorizes a temporary deployment to the staging Worker and a return to its original closed version. The initial dry run uses an expired deadline. Only after `PILOT` does the helper build and check the release with a 15-minute deadline. The five-minute OTP expiry and account token expiration remain independent. The ordinary entry point stays closed. The named entry rejects missing, expired and implausibly distant deadlines.
2. The helper compares the deployed project, sender, D1, service account, workload provider, effective audience and exact OAuth scope. Unexpected settings or an inaccessible remote binding stop the test. Only the named entry can reach the verifier. An unsigned request must fail. Firebase Auth uses in-memory persistence. The authenticated preflight does not send any email.

   For `enroll` only, a fresh secret is scoped to the temporary version and kept out of the release configuration. The operator enters the exact address that received the original probe. The private Worker compares its keyed proof with its own locked recipient. It checks the original send count, no outstanding challenge and an available pilot slot. It returns no mailbox or credentials. The prompt `CREATE` follows a successful match. Enter a unique test password twice in the private terminal. The operator tool checks the match again before the [Firebase client creates the user](https://firebase.google.com/docs/auth/web/password-auth). The password never goes to the Worker. An existing account or ambiguous response stops the run. Inspect Auth before considering a retry. Never change a real account or override a prior result.
3. `SEND` approves one delivery to the exact private test account. Enter only the latest six digits in the hidden prompt. A complete test requires wrong-code rejection, correct-code acceptance, denial of reuse and a fresh verified token with the original UID and email. A lost verification reply triggers a single identity check and no resend. `KS_VERIFIED_REVIEW_REQUIRED` means the account is verified but the complete sequence was not established. `KS_PRIVATE_EMAIL_VERIFIED` records the successful sequence.
4. The helper attempts to [restore](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) the exact previous version even after a failed sign-in or a keyboard interrupt. It first checks the active version and settings. It will not overwrite a concurrent deployment or changed configuration. `KS_CLOSED_STAGING_RESTORED` requires the original version at 100% and a fresh private denial check. A hard disconnect can prevent rollback. On a review marker or absent restoration result, inspect the dashboard. Confirm the correct Worker, private URLs, no schedule and previous closed version before any manual recovery. Never re-enable the old trigger. An expired deadline closes the named entry but does not prove restoration.
5. If a delivery was interrupted, confirm the original closed version first. Within the original expiry, use `python3 workers/email-otp/private-stage.py resume` in the same private checkout. This repeats the protected temporary deployment and offers `VERIFY` only. It cannot call send and works even when the delivery limit is exhausted. If already verified it reports the partial result without repeating a challenge. Never create a second account or reset the budget.
6. Revoke temporary access on completion or failure. Check the dashboard and aggregate D1 results separately. Keep terminal contents out of chat, issues and logs. No test-related change grants approval to enable public verification.

## Production mail budget

Production has no default send allowance. Only for a separately approved, newly provisioned live D1 with the reviewed schema, initialize one `otp_rate_limits` row with key `p3.live.dispatch`, window_start 0 and hits 0. Do not create this marker in the pilot or historical database. Live and pilot evidence are mutually exclusive. Configure `OTP_DAILY_SEND_LIMIT` as a decimal string from 1 through 300 within the approved, available Brevo quota. The code reserves a slot atomically before a provider request. It counts failed or unknown attempts over a rolling 24 hours, including across midnight. Cleanup preserves the marker and removes expired budget events. The cap covers this Worker only. Allow for unrelated account traffic and retained messages. The pilot continues to use the separate absolute ceiling of three.

## Private release Worker

The separate Worker `kharchasaathi-email-otp-live` has a disabled build. Do not use the staging settings, recipient, credentials, identity or database here. On 31 December 2026 the dashboard showed version `d6e4af23` serving the entire private deployment with zero bindings and no routes. Previews and the workers.dev address were both off. Logs remained on, traces off. Review telemetry and redaction before any authentication traffic.

Generate the single ES module offline from the repository root. This command prints source only, with no settings. It omits the named enrollment helper and retains the guards in `src/live.js`.

```sh
node workers/email-otp/bundle-live.mjs | sha256sum
```

The three input files at `23ffc15cb9a1e45fd6acb6d96cb94be518a1e774` produced 20,184 bytes with SHA-256 `99721a0e3a1199920437291bcb18c74f0fff8e105dd11c5409258c3ef38d2e10`. The editor matched the complete local source before deployment. The checksum describes the local build. Cloudflare's version status is a separate check.

The tests exercise both entry points with synthetic identities and a local database. They check single use, budget preservation and shutdown. The dashboard build also has an unconfigured HTTP and scheduler test. The Wrangler harness loads an unbound copy locally. These checks require no account credentials. An editor redirect does not establish the application's HTTP status.

## Release and recovery

After an end-to-end approved pilot, review the origin, logs, expiration, rate-limit behavior, loss of connectivity and recovery link. Require owner approval before any website activation or change to public routing. Use `src/live.js` as the live entry point. It disables both requests and scheduled work in off mode and rejects any pilot settings. The shared code in `src/index.js` is internal. The local rehearsal checks rollback with an outstanding code and verifies that the spend counter survives. The private template uses `src/staging.js` to close the default entry point. In pilot mode the server requires the exact test address. Live mode rejects a staging recipient binding. Production requires its own isolated bindings, an independently approved identity and its own retention schedule. The cleanup handler affects expired Phase 03 entries only and leaves test locks intact.

To stop new code sends, turn the client feature off and disable the Worker route or set its mode to off. Keep the Firebase link flow. Do not restore an earlier unauthenticated sender, change billing or reset accounts. For a pilot rollback, remove only the exact Worker member from the service account's workload identity binding, disable the dedicated provider and remove the pilot binding. Previously issued credentials may remain valid until expiration. Leave the GitHub deployment identity and unrelated roles unchanged. Revoke temporary deployment access and retire the Brevo test key after use.
