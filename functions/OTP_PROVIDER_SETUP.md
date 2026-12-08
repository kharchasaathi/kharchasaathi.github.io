# OTP provider setup — KharchaSaathi Phase 01

## Selected delivery policy

- Primary signup verification: six-digit Numeric Email OTP delivered through Brevo SMTP.
- Secondary/optional mobile verification: Meta WhatsApp Cloud API, only when the user explicitly selects it and provider setup is complete.
- SMS OTP is disabled; WhatsApp failure never triggers automatic SMS.
- Selected Email OTP delivery provider: **Brevo SMTP**.
- The application generates, hashes, expires, rate-limits and verifies OTPs. Brevo is used only as the transactional email delivery relay.
- Never commit provider credentials, OTP values, customer email addresses or phone numbers to Git.

## Brevo SMTP account setup

1. Create or sign in to a Brevo account: https://www.brevo.com/
2. In Brevo, open **Settings → Senders, Domains, IPs → Domains** and add the KharchaSaathi sending domain you control (recommended: `kharchasaathi.in`).
3. Complete Brevo domain authentication. Publish only the exact DNS records Brevo supplies. Check existing SPF and DMARC records first; do not create duplicate SPF or DMARC records.
4. Create a verified sender on the authenticated domain. Suggested sender identity: `KharchaSaathi <no-reply@kharchasaathi.in>`, provided that address/domain is available and verified in the account.
5. Open **Settings → SMTP & API → SMTP** and generate a dedicated Standard SMTP key for KharchaSaathi. Copy it once into a password manager.
6. Do not use a Brevo API key as the SMTP password. Do not send the SMTP key in chat, screenshots, GitHub issues, or commits.

Official setup references:
- Brevo SMTP setup: https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP
- SMTP key creation: https://help.brevo.com/hc/en-us/articles/7959631848850-Create-and-manage-your-SMTP-keys
- Domain authentication (DKIM/DMARC): https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC

## Firebase Functions Secret Manager mapping

Configure these only after confirming the intended **staging Firebase project** and its billing/permissions. The code expects:

| Secret | Brevo value |
|---|---|
| `EMAIL_SMTP_HOST` | `smtp-relay.brevo.com` |
| `EMAIL_SMTP_PORT` | `587` (STARTTLS) |
| `EMAIL_SMTP_USER` | SMTP login shown on Brevo SMTP page |
| `EMAIL_SMTP_PASS` | Dedicated Brevo SMTP key (not API key) |
| `EMAIL_FROM` | Verified sender, e.g. `KharchaSaathi <no-reply@kharchasaathi.in>` |
| `OTP_HASH_SECRET` | Separate high-entropy secret, at least 32 bytes; never reuse the SMTP key |

Port 465 is also supported by the code with implicit TLS. Prefer port 587 for the initial Brevo configuration.

## Current Email OTP safeguards

- Six numeric digits, five-minute expiry and one-time verification.
- 60-second resend cooldown.
- Maximum 3 sends per hour per normalized email.
- Maximum 20 requests per hour per network IP.
- Maximum 5 incorrect verification attempts.
- HMAC-protected OTP digest and normalized-email challenge key.
- Verified email challenge is claimed by the newly created Firebase UID.
- Email OTP sets `emailVerified`; it does not set `phoneVerified`.
- SMTP transport is closed after both successful and failed send attempts.

## Free-plan and delivery considerations

Brevo currently documents 300 email sends per day on its Free plan. Transactional messages beyond the daily allowance may be queued up to its documented retry limit; do not rely on this queue for time-sensitive OTP delivery. Upgrade before production traffic exceeds the free allowance. The Free plan includes Brevo branding.

Official plan limits: https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan

## Staging activation checklist — not yet performed

1. Confirm the staging Firebase project ID, Blaze billing status, Functions v2 permissions and Secret Manager IAM.
2. Verify the sending domain and sender in Brevo.
3. Add the secrets above to **staging only**; never paste credentials into chat.
4. Deploy the relevant Functions to staging only after explicit approval.
5. Send test OTPs to controlled Gmail and non-Gmail mailboxes.
6. Check inbox, spam placement, sender authentication, provider logs and failure handling.
7. Test invalid, expired, replayed codes; cooldown; per-email/IP limits; and Firebase UID binding.
8. Review delivery cost and alerting before considering production activation.

## Optional WhatsApp provider setup

Required Firebase Functions secrets:
- `OTP_HASH_SECRET`: random high-entropy secret (32+ bytes).
- `META_WA_PHONE_NUMBER_ID`
- `META_WA_ACCESS_TOKEN`
- `META_WA_TEMPLATE_NAME`: approved AUTHENTICATION template name using an OTP COPY_CODE button.
- `META_WA_LANGUAGE`: exact approved template language code, e.g. `en_US`.
- `META_GRAPH_API_VERSION`: currently supported Graph API version enabled for the Meta app (Meta documentation currently exposes Graph API v27.0; re-check the version supported by the app when configuring).

### Authentication template requirement

Create an Authentication template with a copy-code OTP button. Example template definition (submit through the WABA `message_templates` endpoint; the template must be approved before sending):

```json
{
  "name": "kharchasaathi_login_code",
  "language": "en_US",
  "category": "AUTHENTICATION",
  "components": [
    { "type": "BODY", "add_security_recommendation": true },
    { "type": "FOOTER", "code_expiration_minutes": 5 },
    {
      "type": "BUTTONS",
      "buttons": [
        { "type": "OTP", "otp_type": "COPY_CODE", "text": "Copy code" }
      ]
    }
  ]
}
```

The send request must pass the same OTP in **both** the body parameter and the button parameter. For a COPY_CODE authentication button, Meta represents the button as a URL button at send time (`sub_type: "url"`, `index: "0"`). The backend now sends both components and has a unit test for this exact payload shape.

WhatsApp activation also requires a WhatsApp Business Account/phone number, approved Authentication template, appropriate token permissions, user opt-in, staging delivery verification and owner approval. No automatic SMS fallback is permitted.

## Safety boundary

No Brevo account, DNS record, SMTP credential, Firebase secret, billing setting, production data, Firebase deployment or PR merge is changed by the documentation/code changes in this branch. Real email delivery remains disabled until staging secrets are configured and a staging test is explicitly approved.
