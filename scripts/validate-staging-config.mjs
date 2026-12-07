import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const firebaserc = JSON.parse(readFileSync(new URL("../.firebaserc", import.meta.url), "utf8"));
const firebaseSource = readFileSync(new URL("../js/firebase.js", import.meta.url), "utf8");

assert.equal(firebaserc.projects?.default, "kharchasaathi-main",
  "The default Firebase project must remain Production.");
assert.equal(firebaserc.projects?.staging, "jiomart-digital",
  "The staging alias must target only jiomart-digital.");
assert.match(firebaseSource, /projectId:\s*"jiomart-digital"/,
  "The staging frontend must connect to jiomart-digital.");
assert.match(firebaseSource, /STAGING safety check failed/,
  "The runtime staging project guard is required.");
assert.doesNotMatch(firebaseSource, /projectId:\s*"kharchasaathi-main"/,
  "The staging frontend must never initialize the Production project.");

console.log("PASS: KharchaSaathi staging config targets jiomart-digital; Production default remains kharchasaathi-main.");
