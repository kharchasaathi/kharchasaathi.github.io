const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const crypto = require("node:crypto");

initializeApp();
const {authorizeOperation} = require("./admin-authorization");
async function requireLiveAdmin(request, action) {
  if (!await authorizeOperation(request, action)) {
    throw new HttpsError("permission-denied", "Current Admin authorization required.");
  }
}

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
    await requireLiveAdmin(request, "activateAdminAccount");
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
  normalizeIndianMobile, phoneKey, generateOtp, hashOtp, safeEqualHex, isExpired, buildWhatsAppTemplateComponents
} = require("./phone-otp");

const otpHashSecret = defineSecret("OTP_HASH_SECRET");
const metaPhoneNumberId = defineSecret("META_WA_PHONE_NUMBER_ID");
const metaAccessToken = defineSecret("META_WA_ACCESS_TOKEN");
const metaTemplateName = defineSecret("META_WA_TEMPLATE_NAME");
const metaTemplateLanguage = defineSecret("META_WA_LANGUAGE");
const metaGraphVersion = defineSecret("META_GRAPH_API_VERSION");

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
    graphVersion: metaGraphVersion.value()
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
        components: buildWhatsAppTemplateComponents(otp)
      }
    })
  });
  if (!response.ok) throw new Error(`WhatsApp provider rejected the request (${response.status}).`);
  return response.json();
}
function publicOtpError(error) {
  if (error instanceof HttpsError) throw error;
  throw new HttpsError("unavailable", "OTP delivery is temporarily unavailable. Please try again later.");
}

exports.sendPhoneOtp = onCall(
  { region: "asia-south1", secrets: [otpHashSecret, metaPhoneNumberId, metaAccessToken, metaTemplateName, metaTemplateLanguage, metaGraphVersion], enforceAppCheck: false },
  async (request) => {
    try {
      const phone = requirePhone(request.data?.phone);
      const s = otpSecrets();
      const key = phoneKey(phone, s.hash);
      const db = getFirestore();
      const challengeRef = db.collection("_phoneOtpChallenges").doc(key);
      const registryRef = db.collection("_verifiedPhoneRegistry").doc(key);
      const now = Date.now();
      const ip = String(request.rawRequest?.ip || "unknown");
      const ipThrottleRef = db.collection("_phoneOtpIpThrottle").doc(hashKey(ip));
      await db.runTransaction(async tx => {
        const snap = await tx.get(ipThrottleRef);
        const state = snap.exists ? snap.data() : {};
        const start = Number(state.windowStart || now);
        const count = start + 60 * 60 * 1000 < now ? 0 : Number(state.count || 0);
        if (count >= 20) throw new HttpsError("resource-exhausted", "Too many mobile verification requests from this network. Try again later.");
        tx.set(ipThrottleRef, {
          windowStart: count ? start : now, count: count + 1,
          expireAt: new Date(now + 48 * 60 * 60 * 1000),
          updatedAt: FieldValue.serverTimestamp()
        });
      });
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
        await challengeRef.set({ delivery: "whatsapp_failed" }, { merge: true });
        throw new HttpsError("unavailable", "WhatsApp delivery failed. No SMS was sent. Please try again later.");
      }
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

// Callable verification may be first to create the profile. Never reissue a
// trial when retrying verification or linking to an existing customer.
async function storeVerification(user, fields) {
  const db = getFirestore();
  const ref = db.collection("users").doc(user.uid);
  await db.runTransaction(async tx => {
    const current = await tx.get(ref);
    if (current.exists) tx.update(ref, fields);
    else {
      // The Admin SDK also needs the private pre-launch decision inside
      // this transaction. Membership depends on the key, never its value.
      const snapshot = await tx.get(db.collection("_trialPolicy").doc("launch"));
      const policy = snapshot.exists && snapshot.data();
      const ids = policy?.prelaunch;
      if (policy?.state !== "sealed-v1" || Object.keys(policy).length !== 3 ||
          !Number.isSafeInteger(policy.authCount) || policy.authCount <= 0 ||
          !ids || typeof ids !== "object" || Array.isArray(ids) ||
          Object.keys(ids).length !== policy.authCount || Object.values(ids).some(v=>v!==true) ||
          Object.hasOwn(ids,user.uid)) {
        throw new HttpsError("failed-precondition", "Account review required.");
      }
      // The Admin SDK bypasses Rules. Never attach an orphan grant to a new
      // profile. The create-only access write below also rejects old proofs.
      const grant = await tx.get(db.collection("_accessGrants").doc(user.uid));
      if (grant.exists) throw new HttpsError("failed-precondition", "Account review required.");
      const start = FieldValue.serverTimestamp();
      tx.create(ref, {email:user.email, createdAt:start,
        businessSetupRequired:true,currencySetupVersion:1,trialStartedAt:start, ...fields});
      tx.create(db.collection("_customerAccess").doc(user.uid), {kind:"trial",start});
    }
  });
}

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
    await storeVerification(user, { phone, phoneVerified: true, phoneVerifiedAt: FieldValue.serverTimestamp() });
    return { success: true, phoneVerified: true };
  }
);


const emailSmtpHost = defineSecret("EMAIL_SMTP_HOST");
const emailSmtpPort = defineSecret("EMAIL_SMTP_PORT");
const emailSmtpUser = defineSecret("EMAIL_SMTP_USER");
const emailSmtpPass = defineSecret("EMAIL_SMTP_PASS");
const emailFrom = defineSecret("EMAIL_FROM");

const { normalizeOtpEmail, emailOtpKey, hashEmailOtp, generateEmailOtp, emailOtpExpired } = require("./email-otp");
function emailOtpConfig() {
  const config = {
    host: emailSmtpHost.value(), port: Number(emailSmtpPort.value() || 587),
    user: emailSmtpUser.value(), pass: emailSmtpPass.value(),
    from: emailFrom.value(), pepper: otpHashSecret.value()
  };
  if (!config.host || !config.user || !config.pass || !config.from || !config.pepper || config.pepper.length < 32) {
    throw new HttpsError("failed-precondition", "Email OTP service is not configured.");
  }
  if (![465, 587].includes(config.port)) throw new HttpsError("failed-precondition", "Email OTP SMTP port must be 465 or 587.");
  return config;
}
async function deliverEmailOtp(email, otp, config) {
  const nodemailer = require("nodemailer");
  const transport = nodemailer.createTransport({
    host: config.host, port: config.port, secure: config.port === 465,
    auth: { user: config.user, pass: config.pass }, connectionTimeout: 10000,
    greetingTimeout: 10000, socketTimeout: 15000
  });
  try {
    await transport.sendMail({
      from: config.from, to: email, subject: "Your KharchaSaathi verification code",
      text: `Your KharchaSaathi verification code is ${otp}. It expires in 5 minutes. Do not share this code with anyone.`,
      html: `<p>Your KharchaSaathi verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p><p>This code expires in 5 minutes. Do not share it with anyone.</p>`
    });
  } finally {
    transport.close();
  }
}
exports.sendEmailOtp = onCall(
  { region: "asia-south1", secrets: [otpHashSecret, emailSmtpHost, emailSmtpPort, emailSmtpUser, emailSmtpPass, emailFrom], enforceAppCheck: false },
  async (request) => {
    try {
      const email = normalizeOtpEmail(request.data?.email);
      const config = emailOtpConfig();
      const key = emailOtpKey(email, config.pepper);
      const ref = getFirestore().collection("_emailOtpChallenges").doc(key);
      const ip = String(request.rawRequest?.ip || "unknown");
      const ipThrottle = getFirestore().collection("_emailOtpIpThrottle").doc(hashKey(ip));
      const now = Date.now(), otp = generateEmailOtp();
      await getFirestore().runTransaction(async tx => {
        const snap = await tx.get(ipThrottle), state = snap.exists ? snap.data() : {};
        const start = Number(state.windowStart || now);
        const count = start + 60 * 60 * 1000 < now ? 0 : Number(state.count || 0);
        if (count >= 20) throw new HttpsError("resource-exhausted", "Too many email code requests from this network. Try again later.");
        tx.set(ipThrottle, { windowStart: count ? start : now, count: count + 1, updatedAt: FieldValue.serverTimestamp() });
      });
      await getFirestore().runTransaction(async tx => {
        const snap = await tx.get(ref), previous = snap.exists ? snap.data() : {};
        const created = previous.createdAt?.toMillis?.() || 0;
        if (created && now - created < 60_000) throw new HttpsError("resource-exhausted", "Please wait before requesting another code.");
        const start = Number(previous.windowStart || now);
        const count = start + 60 * 60 * 1000 < now ? 0 : Number(previous.sendCount || 0);
        if (count >= 3) throw new HttpsError("resource-exhausted", "Email code request limit reached. Try again later.");
        tx.set(ref, { otpHash: hashEmailOtp(email, otp, config.pepper), createdAt: FieldValue.serverTimestamp(),
          expiresAt: new Date(now + 5 * 60 * 1000), attempts: 0, sendCount: count + 1,
          windowStart: count ? start : now, verifiedAt: null, claimedUid: null, delivery: "pending" });
      });
      try {
        await deliverEmailOtp(email, otp, config);
        await ref.set({ delivery: "accepted" }, { merge: true });
        return { success: true };
      } catch (error) {
        await ref.set({ delivery: "failed" }, { merge: true });
        throw new HttpsError("unavailable", "Email delivery failed. Check the address or try again later.");
      }
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      throw new HttpsError("unavailable", "Email verification is temporarily unavailable.");
    }
  }
);
exports.verifyEmailOtp = onCall(
  { region: "asia-south1", secrets: [otpHashSecret], enforceAppCheck: false },
  async request => {
    const email = normalizeOtpEmail(request.data?.email);
    const otp = String(request.data?.otp || "").trim();
    if (!/^\d{6}$/.test(otp)) throw new HttpsError("invalid-argument", "Enter the six-digit code.");
    const ref = getFirestore().collection("_emailOtpChallenges").doc(emailOtpKey(email, otpHashSecret.value()));
    let verified = false;
    await getFirestore().runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpsError("not-found", "Request an email code first.");
      const data = snap.data();
      if (data.delivery !== "accepted") throw new HttpsError("failed-precondition", "Email code delivery was not confirmed.");
      if (emailOtpExpired(data.expiresAt)) throw new HttpsError("deadline-exceeded", "Code expired. Request a new one.");
      if (data.verifiedAt) throw new HttpsError("already-exists", "This code has already been used.");
      const attempts = Number(data.attempts || 0);
      if (attempts >= 5) throw new HttpsError("resource-exhausted", "Too many incorrect attempts. Request a new code.");
      const match = safeEqualHex(data.otpHash, hashEmailOtp(email, otp, otpHashSecret.value()));
      tx.update(ref, { attempts: attempts + (match ? 0 : 1), verifiedAt: match ? FieldValue.serverTimestamp() : null });
      verified = match;
    });
    if (!verified) throw new HttpsError("permission-denied", "Incorrect verification code.");
    return { success: true, verified: true };
  }
);
exports.claimVerifiedEmail = onCall(
  { region: "asia-south1", secrets: [otpHashSecret], enforceAppCheck: false },
  async request => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to finish email verification.");
    const email = normalizeOtpEmail(request.data?.email);
    const auth = getAuth(), user = await auth.getUser(request.auth.uid);
    if (normalizeOtpEmail(user.email) !== email) throw new HttpsError("permission-denied", "The signed-in account email does not match the verified address.");
    const ref = getFirestore().collection("_emailOtpChallenges").doc(emailOtpKey(email, otpHashSecret.value()));
    await getFirestore().runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists || !snap.data().verifiedAt || emailOtpExpired(snap.data().expiresAt)) {
        throw new HttpsError("failed-precondition", "Verify the email code first.");
      }
      const data = snap.data();
      if (data.claimedUid && data.claimedUid !== request.auth.uid) throw new HttpsError("already-exists", "This verification code is already linked to another account.");
      tx.update(ref, { claimedUid: request.auth.uid, claimedAt: FieldValue.serverTimestamp() });
    });
    await auth.updateUser(user.uid, { emailVerified: true });
    await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), emailOtpVerified: true, emailVerificationChannel: "numeric_email_otp" });
    await storeVerification(user, {
      email, emailVerified: true, emailVerificationChannel: "numeric_email_otp",
      emailVerifiedAt: FieldValue.serverTimestamp()
    });
    return { success: true, emailVerified: true, phoneVerified: user.customClaims?.phoneVerified === true };
  }
);


// -----------------------------------------------------------------------------
// Object storage: Cloudflare R2 (primary), Backblaze B2 (selective backup),
// and AWS S3 (optional archive/alternate provider). No provider is provisioned
// or selected until its server-side configuration is supplied.
// -----------------------------------------------------------------------------
const objectStorageConfigSecret = defineSecret("OBJECT_STORAGE_CONFIG");
const storageSecretBindings = [objectStorageConfigSecret];
const storageAdapters = require("./storage-adapters");

function storageValues() {
  try {
    const value = JSON.parse(objectStorageConfigSecret.value() || "{}");
    return {
      defaultProvider: String(value.defaultProvider || "").toLowerCase(),
      r2AccountId: value.r2?.accountId, r2Bucket: value.r2?.bucket,
      r2AccessKeyId: value.r2?.accessKeyId, r2SecretAccessKey: value.r2?.secretAccessKey,
      b2Region: value.b2?.region, b2Bucket: value.b2?.bucket,
      b2AccessKeyId: value.b2?.accessKeyId, b2SecretAccessKey: value.b2?.secretAccessKey,
      s3Region: value.s3?.region, s3Bucket: value.s3?.bucket,
      s3AccessKeyId: value.s3?.accessKeyId, s3SecretAccessKey: value.s3?.secretAccessKey
    };
  } catch (_) {
    throw new HttpsError("failed-precondition", "Object storage configuration is invalid.");
  }
}
function getStorageProvider(provider) {
  try { return storageAdapters.buildProviderConfig(provider, storageValues()); }
  catch (_) { throw new HttpsError("failed-precondition", "The requested object storage provider is not configured."); }
}
function defaultStorageProvider() {
  const provider = storageValues().defaultProvider;
  if (!storageAdapters.PROVIDERS.includes(provider)) {
    throw new HttpsError("failed-precondition", "The primary object storage provider is not configured.");
  }
  return provider;
}
const {verifiedStorageOwner} = require("./storage-identity");
async function requireStorageUser(request) {
  const uid = await verifiedStorageOwner(request,getAuth());
  if (!uid) throw new HttpsError("unauthenticated", "Verify your account and sign in again.");
  return uid;
}
function storageObjectRef(uid, objectId) {
  if (!/^[a-f0-9-]{36}$/i.test(String(objectId || ""))) throw new HttpsError("invalid-argument", "Invalid file reference.");
  return getFirestore().collection("users").doc(uid).collection("storageObjects").doc(objectId);
}

exports.getStorageProviderStatus = onCall(
  { region: "asia-south1", secrets: storageSecretBindings, enforceAppCheck: false },
  async request => {
    await requireLiveAdmin(request, "getStorageProviderStatus");
    const values = storageValues();
    const configured = {};
    for (const provider of storageAdapters.PROVIDERS) {
      try { storageAdapters.buildProviderConfig(provider, values); configured[provider] = true; }
      catch (_) { configured[provider] = false; }
    }
    return { defaultProvider: values.defaultProvider || null, configured };
  }
);

exports.createStorageUploadUrl = onCall(
  { region: "asia-south1", secrets: storageSecretBindings, enforceAppCheck: false },
  async request => {
    const uid = await requireStorageUser(request);
    const provider = defaultStorageProvider();
    const config = getStorageProvider(provider);
    const fileName = String(request.data?.fileName || "file");
    const contentType = String(request.data?.contentType || "").toLowerCase();
    const sizeBytes = Number(request.data?.sizeBytes);
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > storageAdapters.MAX_OBJECT_BYTES) {
      throw new HttpsError("invalid-argument", "File size must be between 1 byte and 25 MB.");
    }
    const objectId = storageAdapters.newObjectId();
    const key = storageAdapters.createObjectKey(uid, objectId, fileName);
    const ref = storageObjectRef(uid, objectId);
    try {
      const signed = await storageAdapters.createUploadUrl(config, key, contentType, sizeBytes);
      await ref.create({
        ownerUid: uid, provider, bucket: config.bucket, objectKey: key,
        fileName: fileName.slice(0, 160), contentType, sizeBytes,
        status: "pending_upload", createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(), backupReplicas: {}
      });
      return { success: true, objectId, uploadUrl: signed.url, expiresIn: signed.expiresIn, method: "PUT",
        requiredHeaders: { "Content-Type": contentType } };
    } catch (_) {
      throw new HttpsError("unavailable", "Could not prepare a secure upload. Please try again.");
    }
  }
);

exports.finalizeStorageUpload = onCall(
  { region: "asia-south1", secrets: storageSecretBindings, enforceAppCheck: false },
  async request => {
    const uid = await requireStorageUser(request);
    const ref = storageObjectRef(uid, request.data?.objectId);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "File record not found.");
    const data = snap.data();
    if (data.ownerUid !== uid || data.status !== "pending_upload") throw new HttpsError("failed-precondition", "This upload cannot be finalized.");
    const config = getStorageProvider(data.provider);
    let head;
    try { head = await storageAdapters.inspectObject(config, storageAdapters.assertOwnedObjectKey(uid, data.objectKey)); }
    catch (_) { throw new HttpsError("failed-precondition", "Uploaded file could not be verified. Retry the upload."); }
    if (head.sizeBytes !== Number(data.sizeBytes) || head.contentType !== data.contentType) {
      throw new HttpsError("data-loss", "Uploaded file metadata does not match the requested upload.");
    }
    await ref.update({ status: "ready", verifiedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    return { success: true, objectId: ref.id, sizeBytes: head.sizeBytes };
  }
);

exports.createStorageDownloadUrl = onCall(
  { region: "asia-south1", secrets: storageSecretBindings, enforceAppCheck: false },
  async request => {
    const uid = await requireStorageUser(request);
    const ref = storageObjectRef(uid, request.data?.objectId);
    const snap = await ref.get();
    if (!snap.exists || snap.data().ownerUid !== uid || snap.data().status !== "ready") {
      throw new HttpsError("not-found", "File is not available.");
    }
    const data = snap.data();
    const config = getStorageProvider(data.provider);
    const key = storageAdapters.assertOwnedObjectKey(uid, data.objectKey);
    const url = await storageAdapters.createDownloadUrl(config, key, data.fileName);
    return { success: true, downloadUrl: url, expiresIn: storageAdapters.URL_TTL_SECONDS };
  }
);

exports.deleteStoredObject = onCall(
  { region: "asia-south1", secrets: storageSecretBindings, enforceAppCheck: false },
  async request => {
    const uid = await requireStorageUser(request);
    const ref = storageObjectRef(uid, request.data?.objectId);
    const snap = await ref.get();
    if (!snap.exists || snap.data().ownerUid !== uid) throw new HttpsError("not-found", "File not found.");
    const data = snap.data();
    const key = storageAdapters.assertOwnedObjectKey(uid, data.objectKey);
    const config = getStorageProvider(data.provider);
    try {
      await storageAdapters.deleteObject(config, key);
      for (const replica of Object.values(data.backupReplicas || {})) {
        if (!replica?.provider || !replica?.objectKey) continue;
        const replicaConfig = getStorageProvider(replica.provider);
        await storageAdapters.deleteObject(replicaConfig, storageAdapters.assertOwnedObjectKey(uid, replica.objectKey));
      }
    } catch (_) {
      throw new HttpsError("unavailable", "The file or one of its backup copies could not be deleted. Its metadata was retained so cleanup can be retried.");
    }
    await ref.delete();
    return { success: true };
  }
);

exports.backupStorageObject = onCall(
  { region: "asia-south1", secrets: storageSecretBindings, enforceAppCheck: false },
  async request => {
    await requireLiveAdmin(request, "backupStorageObject");
    const uid = request.auth.uid;
    const targetProvider = String(request.data?.targetProvider || "").toLowerCase();
    if (!["b2", "s3"].includes(targetProvider)) throw new HttpsError("invalid-argument", "Backup target must be B2 or S3.");
    const ref = storageObjectRef(uid, request.data?.objectId);
    const snap = await ref.get();
    if (!snap.exists || snap.data().status !== "ready") throw new HttpsError("not-found", "Ready source file not found.");
    const data = snap.data();
    if (data.ownerUid !== uid) throw new HttpsError("permission-denied", "File owner mismatch.");
    if (data.provider === targetProvider) throw new HttpsError("invalid-argument", "Choose a different provider for the backup copy.");
    const sourceConfig = getStorageProvider(data.provider);
    const targetConfig = getStorageProvider(targetProvider);
    const sourceKey = storageAdapters.assertOwnedObjectKey(uid, data.objectKey);
    const targetKey = storageAdapters.createObjectKey(uid, ref.id, data.fileName);
    try {
      const result = await storageAdapters.replicateObject(sourceConfig, targetConfig, sourceKey, targetKey);
      await ref.update({
        ["backupReplicas." + targetProvider]: {
          provider: targetProvider, bucket: targetConfig.bucket, objectKey: targetKey, sizeBytes: result.sizeBytes,
          contentType: result.contentType, sha256: result.sha256, verifiedAt: FieldValue.serverTimestamp()
        },
        updatedAt: FieldValue.serverTimestamp()
      });
      return { success: true, provider: targetProvider, sizeBytes: result.sizeBytes };
    } catch (_) {
      throw new HttpsError("unavailable", "Backup copy failed. The original file was not changed.");
    }
  }
);


exports.restoreStorageObjectFromBackup = onCall(
  { region: "asia-south1", secrets: storageSecretBindings, enforceAppCheck: false },
  async request => {
    await requireLiveAdmin(request, "restoreStorageObjectFromBackup");
    const uid = request.auth.uid;
    const objectId = request.data?.objectId;
    const sourceProvider = String(request.data?.sourceProvider || "").toLowerCase();
    if (!["b2", "s3"].includes(sourceProvider)) throw new HttpsError("invalid-argument", "Restore source must be B2 or S3.");
    const ref = storageObjectRef(uid, objectId);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "File metadata not found.");
    const data = snap.data();
    if (data.ownerUid !== uid) throw new HttpsError("permission-denied", "File owner mismatch.");
    const replica = data.backupReplicas?.[sourceProvider];
    if (!replica?.objectKey || replica.provider !== sourceProvider) throw new HttpsError("not-found", "The selected backup copy is not recorded.");
    const targetConfig = getStorageProvider(data.provider);
    const sourceConfig = getStorageProvider(sourceProvider);
    const targetKey = storageAdapters.assertOwnedObjectKey(uid, data.objectKey);
    const sourceKey = storageAdapters.assertOwnedObjectKey(uid, replica.objectKey);
    try {
      await storageAdapters.inspectObject(targetConfig, targetKey);
      throw new HttpsError("already-exists", "The primary object already exists. It was not overwritten.");
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error?.name !== "NotFound" && error?.$metadata?.httpStatusCode !== 404) {
        throw new HttpsError("unavailable", "Could not confirm primary object state. Restore stopped safely.");
      }
    }
    try {
      const result = await storageAdapters.replicateObject(sourceConfig, targetConfig, sourceKey, targetKey);
      if (!replica.sha256 || result.sha256 !== replica.sha256 || result.sizeBytes !== Number(replica.sizeBytes)) {
        await storageAdapters.deleteObject(targetConfig, targetKey);
        throw new HttpsError("data-loss", "Backup checksum does not match its verified metadata.");
      }
      await ref.update({
        status: "ready", restoredAt: FieldValue.serverTimestamp(),
        restoredFrom: sourceProvider, updatedAt: FieldValue.serverTimestamp()
      });
      return { success: true, restoredFrom: sourceProvider, sizeBytes: result.sizeBytes, sha256: result.sha256 };
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      throw new HttpsError("unavailable", "Backup restore failed verification. The backup copy was not changed.");
    }
  }
);
