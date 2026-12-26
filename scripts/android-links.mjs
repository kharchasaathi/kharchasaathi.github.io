// Offline generator only. Supply the public Play app signing certificate fingerprint.
// Review the output before arranging approved hosting at /.well-known/assetlinks.json.
const [packageName, fingerprint, ...extra] = process.argv.slice(2);
if(extra.length || !/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(packageName ?? "") ||
   !/^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/i.test(fingerprint ?? "")){
  console.error("Expected an Android application ID and a colon-separated SHA-256 certificate fingerprint.");
  process.exit(1);
}
console.log(JSON.stringify([{
  relation: ["delegate_permission/common.handle_all_urls"],
  target: {namespace:"android_app", package_name:packageName,
    sha256_cert_fingerprints:[fingerprint.toUpperCase()]}
}], null, 2));
