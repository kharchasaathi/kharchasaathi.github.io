# KharchaSaathi account verification

Updated 30 December 2026 for [Phase 03](KHARCHASAATHI_MASTER_PHASE_TRACKER.md).

## Launch decision

Email is the primary channel. Phase 03 verifies new password accounts by email. Phase 04 plans an optional WhatsApp backup when the email does not arrive. Existing verified users can keep signing in with their password. Registration verification is a one-time proof of control of the address. It is not a second factor on every login. A password reset uses the existing Firebase recovery flow.

| Channel | Decision |
| --- | --- |
| Firebase email action link | Current production path. Keep it available during and after the numeric-code rollout. |
| Six-digit email code | Private pilot in [#156](https://github.com/kharchasaathi/kharchasaathi.github.io/pull/156). Both feature switches remain off. |
| WhatsApp authentication | Planned second option on user request. Paid delivery is disabled pending pricing review, an approved budget and a separately tested rollout. |
| SMS and Firebase Phone Authentication | Excluded. A phone number is optional. |

Email launch can proceed independently of the WhatsApp backup. The [previous design](https://github.com/kharchasaathi/kharchasaathi.github.io/blob/37e9c30baa3c1e065c1c14f0a8d4129bf3897c4b/docs/OTP_AUTHENTICATION_DESIGN.md) and older Cloud Functions are historical context. Do not deploy the older OTP handlers for this flow. Keep customer report sharing independent of authentication.

## What identifies the business

Firebase Auth assigns a UID. The app reads a shop under `users/{uid}` and the [rules](../firestore.rules) check the authenticated UID. Never select a shop by email address, phone number or OTP. Matching email strings alone do not authorize account linking. Keep existing trusted legacy claims and recovery paths during any migration. A new trial requires the verified email and existing server-side admission. A code cannot create a second trial, override an expired subscription, grant admin status or edit financial records.

## Optional WhatsApp backup

[Full mailboxes can reject incoming mail](https://support.google.com/mail/answer/6383854). A missing email may also mean a delay or a spam filter. The app cannot infer the cause from a timeout or a provider acceptance. The following describes the intended Phase 04 flow. No WhatsApp code is sent by the current release.

| Situation | What the app should do |
| --- | --- |
| Email missing | Offer inbox, spam and storage guidance. Keep email retry available after the cooldown. Never send to another channel on a timer, provider error or delivery notification. |
| Eligible existing account | After the user selects WhatsApp, show the masked destination, confirm consent and send only to a number already verified and bound to this UID for that purpose. Do not accept a replacement number during recovery. |
| First registration or no prior binding | A WhatsApp check can prove control of a number only. It cannot set Firebase `emailVerified`, grant a trial, reset a password or open another shop. Keep the pending UID and allow email retry after freeing space. A separate onboarding design is required before allowing phone-only enrollment. |
| Ordinary verified login | Keep the current sign-in process. Never require a second code simply because a number was enrolled. |

Before activation, require fresh authentication to enroll or change a backup number. Bind each challenge to the UID, purpose, channel, destination and session. Use separate codes for each channel. Expire replaced challenges for the same operation. Reject replay, expired codes, cross-account attempts and requests after a number change. Keep the Firebase email action independent. A WhatsApp proof must never be submitted to the email verification handler.

Use an approved authentication template, opt-in, server-side attempt limits and a separate owner-approved spending ceiling. Count uncertain deliveries conservatively and prevent duplicate charges from retries. Test the full-inbox, missing-number, no-consent, budget-exhaustion and account-switch cases before making the option visible. A separate recovery review is required before changing password reset or access rules.

## How the pilot works

1. The signed-in unverified password user presents a fresh Firebase ID token. The Worker verifies the token and rechecks that Firebase still associates the exact email with this UID. The client cannot choose a recipient.
2. Cloudflare Workers generate six digits. D1 stores keyed digests and counters. Brevo sends the message using its transactional API. Reject an incorrect code, a different UID, an expired code and repeated use. The code expires in five minutes or after five attempts. A resend waits 60 seconds. The hourly limits are three sends per mailbox and twenty authenticated send requests per IP. Private service calls share one isolated bucket.
3. After the code is consumed, the Worker uses a [federated Google binding](https://developers.cloudflare.com/workers/configuration/federated-credentials/google-cloud/) to request a single Firebase verification action. [Returning the action link](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/sendOobCode) avoids a second verification email. Apply the action on the server. The browser must see a fresh verified token for the same UID and email before proceeding.
4. If the reply is lost, recheck account status without resubmitting the code. Preserve the native verification link. Keep credentials, verification values, links and addresses out of logs and version control.

## Cost controls

[Brevo Free](https://www.brevo.com/products/transactional-email/) includes 300 email sends per day across the account. Each resend uses capacity. A [deferred transactional email](https://help.brevo.com/hc/en-us/articles/8292912279954-Add-or-remove-emails-from-your-plan) can arrive after a code expires. Never extend a code to accommodate a queue. Check the actual plan, shared traffic, quota and delivery health before allowing the live pilot.

The isolated test database permits three lifetime outbound attempts across the earlier probe and pilot combined. The live Worker requires its own database, an explicit enable marker and a positive rolling 24-hour limit no greater than 300. A timeout uses an attempt. This limit controls this Worker only. Reserve headroom for other Brevo use and monitor the separate Workers and D1 quotas.

[Meta pricing](https://business.whatsapp.com/products/platform-pricing) places OTPs in the authentication category. Free customer service replies and limited promotional entry windows do not cover ordinary verification for every signup. Verify the account's applicable domestic or international authentication rate, taxes and provider fees before approving a budget. The owner has selected the channel. Spending requires separate approval.

## Release gate

See [the staging procedure and recovery instructions](../workers/email-otp/README.md). Require the deployed private binding and an end-to-end test on the approved account. Verify independent production resources and approved limits, confirm release approval, deploy and test the Worker first, then enable the web app and check both hosting deployments. Existing email links stay available if any gate fails.
