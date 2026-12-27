import vm from "node:vm";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from "@firebase/rules-unit-testing";
import {
  doc,
  deleteDoc,
  deleteField,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc
} from "firebase/firestore";

const projectId = "kharchasaathi-rules-test";
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8")
    }
  });
});

after(async () => {
  await env?.cleanup();
});

test("unauthenticated clients cannot read or write user data", async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, "users/accountA")));
  await assertFails(setDoc(doc(db, "users/accountA/data/stock"), { value: [] }));
});

// Keep this interim policy compatible with the actual numeric-date initializer
// in the published client. No Firebase or external network access from the VM.
const source = readFileSync(new URL("../js/firebase.js", import.meta.url), "utf8");
const initializer = source.match(/async function ensureUserDoc\(user\)\{[\s\S]*?\n\}/)?.[0];
const email = "owner@example.test";
const account = (uid, claims = {}) => env.authenticatedContext(uid, {
  email, email_verified: true, auth_time: Math.floor(Date.now() / 1000), ...claims
}).firestore();

async function signupData(uid, admin = false) {
  assert.ok(initializer, "Review the signup initializer after client changes");
  let saved;
  const ref = {
    get: async () => ({ exists: false }),
    set: async data => { saved = structuredClone(data); }
  };
  const db = { collection: name => ({
    doc: id => {
      assert.equal(name, "users");
      assert.equal(id, uid);
      return ref;
    }
  }) };
  const user = { uid, email, getIdTokenResult: async () => ({ claims: { admin } }) };
  await vm.runInNewContext(initializer + "\nensureUserDoc(user)", { window: {}, user, db });
  assert.ok(saved);
  return saved;
}

test("the published signup, business setup and owner module writes still work", async () => {
  const db = account("accountA");
  const root = doc(db, "users/accountA");
  const data = await signupData("accountA");
  await assertSucceeds(setDoc(root, data));
  await assertSucceeds(setDoc(root, {
    businessSetupRequired: false, businessSetupCompletedAt: Date.now()
  }, { merge: true }));
  const profile = (await assertSucceeds(getDoc(root))).data();
  assert.equal(profile.businessSetupRequired, false);
  assert.equal(profile.trialEndsAt, data.trialEndsAt);
  for (const path of ["data/stock", "ledger/day", "ledgerPostings/receipt", "settings/profile", "resetArchives/test"]) {
    const child = doc(db, "users/accountA/" + path);
    await assertSucceeds(setDoc(child, { value: [] }));
    await assertSucceeds(getDoc(child));
    await assertFails(getDoc(doc(account("other"), child.path)));
  }
});

test("only a matching free trial can be created by the current client", async () => {
  const uid = "invalidSignup", path = "users/" + uid;
  const target = doc(account(uid), path);
  const data = await signupData(uid);
  const late = data.createdAt + 600000;
  for (const fields of [
    { email: "another@example.test" }, { createdAt: serverTimestamp() },
    { createdAt: late, trialStartedAt: late, trialEndsAt: late + 1209600000 },
    { trialEndsAt: data.trialStartedAt + 2592000000 }, { trialEndsAt: data.trialStartedAt },
    { currencySetupVersion: 2 }, { businessSetupRequired: false }, { plan: "annual" },
    { subscriptionActive: true }, { subscriptionExempt: true }, { admin: true },
    { phoneVerified: true }, { role: "owner" }
  ]) await assertFails(setDoc(target, { ...data, ...fields }));
  await assertFails(setDoc(doc(account(uid, { admin: true }), path), await signupData(uid, true)));
  for (const claims of [{ tenant_id: "tenant" }, { firebase: { tenant: "tenant" } }, { ksLeaseWriter: true }]) {
    await assertFails(setDoc(doc(account(uid, claims), path), data));
  }
  await assertFails(setDoc(doc(account("other"), path), data));
  await assertSucceeds(setDoc(target, data));
  await assertFails(deleteDoc(target));
});

test("old profiles preserve their exact entitlements and cannot be deleted or replaced", async () => {
  const data = await signupData("earlier");
  const oldTime = Date.now() - 15 * 86400000;
  for (const [uid, original] of [
    ["earlier", { ...data, createdAt: oldTime, trialStartedAt: oldTime, trialEndsAt: oldTime + 1209600000 }],
    ["paid", { email, plan: "annual", subscriptionActive: true, subscriptionEndsAt: Date.now() + 5000000 }],
    ["legacyAdmin", { email, accountType: "admin", subscriptionExempt: true }]
  ]) {
    const path = "users/" + uid;
    await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), path), original));
    const root = doc(account(uid, { email_verified: false }), path);
    for (const patch of [
      { trialEndsAt: Date.now() + 9999999 }, { plan: "lifetime" },
      { subscriptionActive: !original.subscriptionActive }, { admin: true },
      { phoneVerified: true }, { email: deleteField() }
    ]) {
      await assertFails(updateDoc(root, { businessSetupRequired: false, businessSetupCompletedAt: Date.now(), ...patch }));
    }
    await assertFails(setDoc(root, data));
    await assertFails(deleteDoc(root));
    assert.deepEqual((await getDoc(root)).data(), original);
  }
});

test("failed signup cleanup is limited to a fresh unverified pending profile", async () => {
  const uid = "pending", path = "users/" + uid;
  const root = doc(account(uid, { email_verified: false }), path);
  await assertSucceeds(setDoc(root, await signupData(uid)));
  for (const claims of [
    { email_verified: true }, { email_verified: false, phoneVerified: true },
    { email_verified: false, auth_time: Math.floor(Date.now() / 1000) - 600 }
  ]) await assertFails(deleteDoc(doc(account(uid, claims), path)));
  await assertSucceeds(deleteDoc(root));
});

test("one user cannot read or write another user's documents", async () => {
  const dbA = env.authenticatedContext("accountA").firestore();
  const dbB = env.authenticatedContext("accountB").firestore();
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users/accountB/data/stock"), { value: ["private"] });
  });
  await assertFails(getDoc(doc(dbA, "users/accountB/data/stock")));
  await assertFails(setDoc(doc(dbA, "users/accountB/data/stock"), { value: ["tampered"] }));
  await assertFails(getDoc(doc(dbB, "users/accountA")));
});

test("unapproved top-level collections are denied", async () => {
  const db = env.authenticatedContext("accountA").firestore();
  await assertFails(getDoc(doc(db, "admin/config")));
  await assertFails(setDoc(doc(db, "referrals/reward-1"), { amount: 100 }));
});

test("storage object metadata is readable by its owner but server-write-only", async () => {
  const db = env.authenticatedContext("accountA").firestore();
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users/accountA/storageObjects/object-1"), {
      ownerUid: "accountA", provider: "r2", objectKey: "users/accountA/object-1/file.pdf"
    });
  });
  await assertSucceeds(getDoc(doc(db, "users/accountA/storageObjects/object-1")));
  await assertFails(setDoc(doc(db, "users/accountA/storageObjects/fake"), {
    ownerUid: "accountA", provider: "s3", objectKey: "users/accountB/private.pdf"
  }));
});

test("a user cannot read another account's storage metadata", async () => {
  const dbA = env.authenticatedContext("accountA").firestore();
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "users/accountB/storageObjects/object-2"), {
      ownerUid: "accountB", provider: "r2", objectKey: "users/accountB/private.pdf"
    });
  });
  await assertFails(getDoc(doc(dbA, "users/accountB/storageObjects/object-2")));
});
