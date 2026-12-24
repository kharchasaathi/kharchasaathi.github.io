"use strict";

// Keep legacy callable entry points compatible with the same current decision
// used by the Spark Worker. A cached Firebase custom claim grants nothing here.
const currentPolicyUrl = "https://kharchasaathi.in/api/admin-auth/authorize";
const storageActions = new Set(["backupStorageObject","restoreStorageObjectFromBackup"]);
async function authorizeOperation(request, operation, send = fetch) {
  const uid = request.auth?.uid;
  if (!uid || (!storageActions.has(operation) && operation !== "getStorageProviderStatus" &&
      operation !== "activateAdminAccount")) return false;
  if (storageActions.has(operation) && request.data?.uid !== uid) return false;
  const authorization = request.rawRequest?.headers?.authorization;
  if (typeof authorization !== "string" || !/^Bearer [^\s]+$/.test(authorization)) return false;
  try {
    const result = await send(currentPolicyUrl, {
      method: "POST", headers: {Authorization: authorization}, redirect:"error",
      cache:"no-store", signal:AbortSignal.timeout(6000)
    });
    if (!result.ok) return false;
    const decision = await result.json();
    return decision.uid === uid && decision.admin === true && decision.lifetimeFree === true &&
      decision.entitlementSource === "live-admin-allowlist";
  } catch { return false; }
}

module.exports = { authorizeOperation };
