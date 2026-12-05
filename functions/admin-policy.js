function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function parseAllowlist(raw) {
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(parsed)) return [];
  return [...new Set(parsed.map(normalizeEmail).filter(email => /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)))];
}

function isGoogleVerified(authContext, email) {
  const token = authContext?.token || {};
  const identities = token.firebase?.identities?.["google.com"] || [];
  return token.email_verified === true
    && token.firebase?.sign_in_provider === "google.com"
    && Array.isArray(identities) && identities.length > 0
    && normalizeEmail(token.email) === normalizeEmail(email);
}

function hasRequiredProviders(providerData, email) {
  const providers = Array.isArray(providerData) ? providerData : [];
  return providers.some(provider => provider.providerId === "google.com" && normalizeEmail(provider.email) === normalizeEmail(email))
    && providers.some(provider => provider.providerId === "password");
}

function buildAdminClaims(existingClaims, email) {
  return { ...(existingClaims || {}), admin: true, adminEmail: normalizeEmail(email) };
}

module.exports = { normalizeEmail, parseAllowlist, isGoogleVerified, hasRequiredProviders, buildAdminClaims };
