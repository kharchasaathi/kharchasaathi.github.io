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
  getDoc,
  setDoc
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

test("a user can access their own profile and module snapshots", async () => {
  const db = env.authenticatedContext("accountA").firestore();
  await assertSucceeds(setDoc(doc(db, "users/accountA"), { email: "a@example.test" }));
  await assertSucceeds(setDoc(doc(db, "users/accountA/data/stock"), { value: [] }));
  await assertSucceeds(getDoc(doc(db, "users/accountA/data/stock")));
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
