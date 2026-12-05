const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const crypto = require("node:crypto");

initializeApp();
const adminEmailAllowlist = defineSecret("ADMIN_EMAIL_ALLOWLIST");

const { normalizeEmail, parseAllowlist, isGoogleVerified, hasRequiredProviders, buildAdminClaims } = require("./admin-policy");
function allowedEmails() {
  return parseAllowlist(adminEmailAllowlist.value());
}

function hashKey(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

// Public callable: only reports whether the submitted address is on the
// private owner-managed allowlist. It never returns the allowlist.
exports.checkAdminInvitation = onCall(
  { region: "asia-south1", secrets: [adminEmailAllowlist], enforceAppCheck: false },
  async (request) => {
    const email = normalizeEmail(request.data?.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpsError("invalid-argument", "Enter a valid email address.");
    }
    const ip = String(request.rawRequest?.ip || "unknown");
    const db = getFirestore();
    const throttleRef = db.collection("_adminEnrollmentThrottle").doc(hashKey(ip + ":" + email));
    const now = Date.now();
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(throttleRef);
      const state = snap.exists ? snap.data() : {};
      const windowStart = Number(state.windowStart || now);
      const count = windowStart + 15 * 60 * 1000 < now ? 0 : Number(state.count || 0);
      if (count >= 8) throw new HttpsError("resource-exhausted", "Too many attempts. Please try again later.");
      tx.set(throttleRef, { windowStart: count ? windowStart : now, count: count + 1, updatedAt: FieldValue.serverTimestamp() });
    });
    if (!allowedEmails().includes(email)) {
      return { eligible: false, message: "Your email is not registered as an admin." };
    }
    return { eligible: true };
  }
);

// Call only after Google Sign-In and the personal email/password credential
// have been linked. Admin privileges are granted by trusted server code only.
exports.activateAdminAccount = onCall(
  { region: "asia-south1", secrets: [adminEmailAllowlist], enforceAppCheck: false },
  async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in with the approved Google account first.");
    const email = normalizeEmail(request.auth.token.email);
    if (!allowedEmails().includes(email)) throw new HttpsError("permission-denied", "Your email is not registered as an admin.");
    if (!isGoogleVerified(request.auth, email)) {
      throw new HttpsError("permission-denied", "Verify the approved Google account to continue.");
    }

    const uid = request.auth.uid;
    const auth = getAuth();
    const user = await auth.getUser(uid);
    if (!user.emailVerified || normalizeEmail(user.email) !== email) {
      throw new HttpsError("permission-denied", "The verified account email does not match the Admin invitation.");
    }
    if (!hasRequiredProviders(user.providerData, email)) {
      throw new HttpsError("failed-precondition", "Complete Google verification and create your password before activating Admin access.");
    }

    await auth.setCustomUserClaims(uid, buildAdminClaims(user.customClaims, email));
    await getFirestore().collection("users").doc(uid).set({
      email,
      accountType: "admin",
      subscriptionExempt: true,
      adminActivatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    return { success: true };
  }
);

const {
  normalizeIndianMobile, phoneKey, generateOtp, hashOtp, safeEqualHex, isExpired
} = require("./phone-otp");

const otpHashSecret = defineSecret("OTP_HASH_SECRET");
const metaPhoneNumberId = defineSecret("META_WA_PHONE_NUMBER_ID");
const metaAccessToken = defineSecret("META_WA_ACCESS_TOKEN");
const metaTemplateName = defineSecret("META_WA_TEMPLATE_NAME");
const metaTemplateLanguage = defineSecret("META_WA_LANGUAGE");
const metaGraphVersion = defineSecret("META_GRAPH_API_VERSION");
const msg91AuthKey = defineSecret("MSG91_AUTH_KEY");
const msg91TemplateId = defineSecret("MSG91_TEMPLATE_ID");

function requirePhone(value) {
  try { return normalizeIndianMobile(value); }
  catch (_) { throw new HttpsError("invalid-argument", "Enter a valid 10-digit Indian mobile number."); }
}

function otpSecrets() {
  const values = {
    hash: otpHashSecret.value(),
    metaPhoneId: metaPhoneNumberId.value(),
    metaToken: metaAccessToken.value(),
    metaTemplate: metaTemplateName.value(),
    metaLanguage: metaTemplateLanguage.value() || "en",
    graphVersion: metaGraphVersion.value(),
    msg91Key: msg91AuthKey.value(),
    msg91Template: msg91TemplateId.value()
  };
  if (!values.hash || values.hash.length < 32) throw new HttpsError("failed-precondition", "OTP service is not configured.");
  return values;
}
async function sendWhatsAppOtp(phone, otp, s) {
  const url = `https://graph.facebook.com/${s.graphVersion}/${s.metaPhoneId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${s.metaToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", recipient_type: "individual", to: phone,
      type: "template",
      template: {
        name: s.metaTemplate, language: { code: s.metaLanguage },
        components: [{ type: "body", parameters: [{ type: "text", text: otp }] }]
      }
    })
  });
  if (!response.ok) throw new Error(`WhatsApp provider rejected the request (${response.status}).`);
  return response.json();
}
async function sendMsg91Otp(phone, otp, s) {
  const url = new URL("https://control.msg91.com/api/v5/otp");
  url.searchParams.set("template_id", s.msg91Template);
  url.searchParams.set("mobile", phone);
    url.searchParams.set("otp", otp);
  url.searchParams.set("otp_expiry", "5");
  const response = await fetch(url, { method: "POST", headers: { authkey: s.msg91Key, "Content-Type": "application/json" } });
  if (!response.ok) throw new Error(`SMS provider rejected the request (${response.status}).`);
  const result = await response.json();
  if (result.type && String(result.type).toLowerCase() === "error") throw new Error("SMS provider rejected the request.");
  return result;
}
function publicOtpError(error) {
  if (error instanceof HttpsError) throw error;
  throw new HttpsError("unavailable", "OTP delivery is temporarily unavailable. Please try again later.");
}

exports.sendPhoneOtp = onCall(
  { region: "asia-south1", secrets: [otpHashSecret, metaPhoneNumberId, metaAccessToken, metaTemplateName, metaTemplateLanguage, metaGraphVersion, msg91AuthKey, msg91TemplateId], enforceAppCheck: false },
  async (request) => {
    try {
      const phone = requirePhone(request.data?.phone);
      const s = otpSecrets();
      const key = phoneKey(phone, s.hash);
      const db = getFirestore();
      const challengeRef = db.collection("_phoneOtpChallenges").doc(key);
      const registryRef = db.collection("_verifiedPhoneRegistry").doc(key);
      const now = Date.now();
      const otp = generateOtp();
      const digest = hashOtp(phone, otp, s.hash);
      await db.runTransaction(async (tx) => {
        const registrySnap = await tx.get(registryRef);
        if (registrySnap.exists) throw new HttpsError("already-exists", "This mobile number is already registered.");
        const snap = await tx.get(challengeRef);
        const previous = snap.exists ? snap.data() : {};
        const created = previous.createdAt?.toMillis?.() || 0;
        if (created && now - created < 45_000) throw new HttpsError("resource-exhausted", "Please wait before requesting another OTP.");
        const lastWindow = Number(previous.windowStart || now);
        const count = lastWindow + 60 * 60 * 1000 < now ? 0 : Number(previous.sendCount || 0);
        if (count >= 5) throw new HttpsError("resource-exhausted", "OTP request limit reached. Try again later.");
        tx.set(challengeRef, {
          otpHash: digest, createdAt: FieldValue.serverTimestamp(),
          expiresAt: new Date(now + 5 * 60 * 1000), attempts: 0,
          sendCount: count + 1, windowStart: count ? lastWindow : now,
          verifiedAt: null, claimedUid: null, delivery: "pending", smsSent: false
        });
      });
      try {
        await sendWhatsAppOtp(phone, otp, s);
        await challengeRef.set({ delivery: "whatsapp_accepted" }, { merge: true });
        return { success: true, channel: "whatsapp", fallbackAvailableAfterSeconds: 45 };
      } catch (waError) {
        await sendMsg91Otp(phone, otp, s);
        await challengeRef.set({ delivery: "sms_fallback", smsSent: true }, { merge: true });
        return { success: true, channel: "sms" };
      }
    } catch (error) { return publicOtpError(error); }
  }
);

exports.requestPhoneOtpSmsFallback = onCall(
  { region: "asia-south1", secrets: [otpHashSecret, metaPhoneNumberId, metaAccessToken, metaTemplateName, metaTemplateLanguage, metaGraphVersion, msg91AuthKey, msg91TemplateId], enforceAppCheck: false },
  async (request) => {
    try {
      const phone = normalizeIndianMobile(request.data?.phone);
      const s = otpSecrets();
      const ref = getFirestore().collection("_phoneOtpChallenges").doc(phoneKey(phone, s.hash));
      let freshOtp = "";
      await getFirestore().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists || isExpired(snap.data().expiresAt)) throw new HttpsError("failed-precondition", "Request a new OTP first.");
        const data = snap.data();
        if (data.smsSent || data.smsFallbackRequested) throw new HttpsError("already-exists", "SMS fallback has already been requested.");
        if (Date.now() - (data.createdAt?.toMillis?.() || 0) < 45_000) throw new HttpsError("failed-precondition", "SMS fallback will be available after 45 seconds.");
        if (Number(data.smsFallbackCount || 0) >= 1) throw new HttpsError("resource-exhausted", "SMS fallback limit reached for this OTP.");
        freshOtp = generateOtp();
        tx.update(ref, { smsFallbackRequested: true });
      });
      try {
        await sendMsg91Otp(phone, freshOtp, s);
      } catch (sendError) {
        await ref.set({ smsFallbackRequested: false }, { merge: true });
        throw sendError;
      }
      await ref.set({
        otpHash: hashOtp(phone, freshOtp, s.hash),
        createdAt: FieldValue.serverTimestamp(),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        attempts: 0, smsSent: true, smsFallbackCount: 1,
        delivery: "sms_fallback", verifiedAt: null, smsFallbackRequested: false
      }, { merge: true });
      return { success: true, channel: "sms" };
    } catch (error) { return publicOtpError(error); }
  }
);
exports.verifyPhoneOtp = onCall(
  { region: "asia-south1", secrets: [otpHashSecret], enforceAppCheck: false },
  async (request) => {
    const phone = normalizeIndianMobile(request.data?.phone);
    const otp = String(request.data?.otp || "").trim();
    if (!/^\d{6}$/.test(otp)) throw new HttpsError("invalid-argument", "Enter the six-digit OTP.");
    const secret = otpHashSecret.value();
    const ref = getFirestore().collection("_phoneOtpChallenges").doc(phoneKey(phone, secret));
    let verified = false;
    await getFirestore().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpsError("not-found", "Request an OTP first.");
      const data = snap.data();
      if (isExpired(data.expiresAt)) throw new HttpsError("deadline-exceeded", "OTP expired. Request a new one.");
      if (data.verifiedAt) throw new HttpsError("already-exists", "This OTP has already been used.");
      if (data.smsFallbackRequested) throw new HttpsError("resource-exhausted", "SMS fallback is being sent. Wait for the new code.");
      const attempts = Number(data.attempts || 0);
      if (attempts >= 5) throw new HttpsError("resource-exhausted", "Too many incorrect OTP attempts. Request a new OTP.");
      const match = safeEqualHex(data.otpHash, hashOtp(phone, otp, secret));
      tx.update(ref, { attempts: attempts + (match ? 0 : 1), verifiedAt: match ? FieldValue.serverTimestamp() : null });
      verified = match;
    });
    if (!verified) throw new HttpsError("permission-denied", "Incorrect OTP.");
    return { success: true, verified: true };
  }
);

exports.claimVerifiedPhone = onCall(
  { region: "asia-south1", secrets: [otpHashSecret], enforceAppCheck: false },
  async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to finish phone verification.");
    const phone = normalizeIndianMobile(request.data?.phone);
    const secret = otpHashSecret.value();
    const key = phoneKey(phone, secret);
    const ref = getFirestore().collection("_phoneOtpChallenges").doc(key);
    const registryRef = getFirestore().collection("_verifiedPhoneRegistry").doc(key);
    const db = getFirestore();
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const registry = await tx.get(registryRef);
      if (!snap.exists) throw new HttpsError("failed-precondition", "Verify the OTP first.");
      const data = snap.data();
      if (!data.verifiedAt || isExpired(data.expiresAt)) throw new HttpsError("failed-precondition", "Phone verification has expired. Verify again.");
      if (registry.exists && registry.data().uid !== request.auth.uid) throw new HttpsError("already-exists", "This mobile number is already linked to another account.");
      tx.set(registryRef, { uid: request.auth.uid, verifiedAt: FieldValue.serverTimestamp() }, { merge: true });
      tx.update(ref, { claimedUid: request.auth.uid, claimedAt: FieldValue.serverTimestamp() });
    });
    const auth = getAuth();
    const user = await auth.getUser(request.auth.uid);
    await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), phoneVerified: true, verifiedPhone: phone });
    await db.collection("users").doc(user.uid).set({ phone, phoneVerified: true, phoneVerifiedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { success: true, phoneVerified: true };
  }
);
