# Phone OTP provider setup (Phase 01)

## Selected low-cost route
- Primary: direct Meta WhatsApp Cloud API authentication template.
- No automatic SMS fallback. WhatsApp delivery failures are reported without sending an SMS.
- The application owns OTP generation, expiry, attempt limits and verification. Provider APIs only deliver the code.
- Do not add provider keys, OTP values, phone numbers or customer data to Git.

## Required Firebase Secret Manager secrets
Set these only after confirming the active Firebase project:
- `OTP_HASH_SECRET`: random high-entropy secret (32+ bytes).
- `META_WA_PHONE_NUMBER_ID`
- `META_WA_ACCESS_TOKEN`
- `META_WA_TEMPLATE_NAME`: approved authentication template with one body variable for the code.
- `META_WA_LANGUAGE`: template language code, e.g. `en`.
- `META_GRAPH_API_VERSION`: supported Graph API version enabled for the Meta app.

## Owner activation checklist
1. Create/verify Meta Business Portfolio and WhatsApp Business Account.
2. Add and verify a business phone number; configure billing/payment method if Meta requires it.
3. Create and get approval for an Authentication template with a single OTP variable and required copy-code/security wording.
4. Generate a production system-user token with only required WhatsApp permissions and store it in Secret Manager.
5. Confirm Firebase project ID, Blaze billing, Functions v2 deployment permissions and Secret Manager IAM before setting secrets.
6. Deploy Functions to a staging Firebase project first. Do not paste secrets into chat or screenshots.
7. Verify successful WhatsApp delivery, provider rejection handling, invalid/expired/replayed OTP, cooldown, attempt limit, phone uniqueness and UID binding.
8. Enable production only after staging and cost alerts are verified.

## Current implementation boundary
The code intentionally does not send any message until all required secrets and approved provider templates are configured. No production provider account, secret, billing, Auth provider, Firestore Rules or deployment is changed by this PR.


## Official provider references
- Meta WhatsApp Cloud API setup: https://developers.facebook.com/docs/whatsapp/cloud-api/overview
- MSG91 SendOTP API (V5): https://docs.msg91.com/en/otp/sendotp
- MSG91 DLT registration: https://msg91.com/en/help/dlt-registration-in-india/dlt-process
- MSG91 DLT content-template approval: https://msg91.com/en/help/dlt-registration-in-india/get-approval-for-your-sms-content-on-dlt-platform


## Delivery policy
WhatsApp is the primary mobile verification channel. A WhatsApp provider error must never trigger a paid SMS automatically. Numeric Email OTP is a separate alternative flow under development; it will require an email delivery provider configuration before real dispatch. Do not enable paid delivery until staging verification and owner approval.
