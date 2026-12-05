# Phone OTP provider setup (Phase 01)

## Selected low-cost route
- Primary: direct Meta WhatsApp Cloud API authentication template.
- Fallback: MSG91 OTP API, using a registered DLT-compliant Indian SMS template.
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
- `MSG91_AUTH_KEY`
- `MSG91_TEMPLATE_ID`: approved DLT/MSG91 OTP template ID.

## Owner activation checklist
1. Create/verify Meta Business Portfolio and WhatsApp Business Account.
2. Add and verify a business phone number; configure billing/payment method if Meta requires it.
3. Create and get approval for an Authentication template with a single OTP variable and required copy-code/security wording.
4. Generate a production system-user token with only required WhatsApp permissions and store it in Secret Manager.
5. Complete MSG91 account KYC and Indian DLT requirements. Register the business entity, add MSG91 as telemarketer if required by the selected operator, register/map the sender header and get the OTP content template approved. MSG91's published DLT FAQ currently states an entity-registration fee of ₹5,000 + GST; confirm the exact operator fee and applicability in the chosen DLT portal before paying. Store API key and OTP template ID in Secret Manager.
6. Confirm Firebase project ID, Blaze billing, Functions v2 deployment permissions and Secret Manager IAM before setting secrets.
7. Deploy Functions to a staging Firebase project first. Do not paste secrets into chat or screenshots.
8. Verify successful delivery, provider rejection fallback, invalid/expired/replayed OTP, cooldown, attempt limit, phone uniqueness and UID binding.
9. Enable production only after staging and cost alerts are verified.

## Current implementation boundary
The code intentionally does not send any message until all required secrets and approved provider templates are configured. No production provider account, secret, billing, Auth provider, Firestore Rules or deployment is changed by this PR.


## Official provider references
- Meta WhatsApp Cloud API setup: https://developers.facebook.com/docs/whatsapp/cloud-api/overview
- MSG91 SendOTP API (V5): https://docs.msg91.com/en/otp/sendotp
- MSG91 DLT registration: https://msg91.com/en/help/dlt-registration-in-india/dlt-process
- MSG91 DLT content-template approval: https://msg91.com/en/help/dlt-registration-in-india/get-approval-for-your-sms-content-on-dlt-platform
