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
