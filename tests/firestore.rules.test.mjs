import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc
} from "firebase/firestore";

const projectId = "kharchasaathi-rules-test";
const jioMartAdminEmail = "abidalimohammad94@gmail.com";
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

test("unauthenticated clients cannot read or write KharchaSaathi user data", async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, "users/accountA")));
  await assertFails(setDoc(doc(db, "users/accountA/data/stock"), { value: [] }));
});

test("a user can access only their own profile and module snapshots", async () => {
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

test("existing JioMart CMS pages remain publicly readable", async () => {
  const db = env.unauthenticatedContext().firestore();
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "pages/home"), { blocks: [] });
  });
  await assertSucceeds(getDoc(doc(db, "pages/home")));
});

test("existing JioMart products remain publicly readable", async () => {
  const db = env.unauthenticatedContext().firestore();
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), "products/productA"), { name_en: "Test" });
  });
  await assertSucceeds(getDocs(collection(db, "products")));
});

test("only the existing JioMart owner account can modify CMS pages and products", async () => {
  const adminDb = env.authenticatedContext("jmd-admin", { email: jioMartAdminEmail }).firestore();
  const otherDb = env.authenticatedContext("other-user", { email: "other@example.test" }).firestore();

  await assertSucceeds(setDoc(doc(adminDb, "pages/home"), { blocks: [] }));
  await assertSucceeds(setDoc(doc(adminDb, "products/productA"), { name_en: "Test" }));
  await assertFails(setDoc(doc(otherDb, "pages/home"), { blocks: ["tamper"] }));
  await assertFails(deleteDoc(doc(otherDb, "products/productA")));
});

test("unapproved top-level collections are denied", async () => {
  const db = env.authenticatedContext("accountA").firestore();
  await assertFails(getDoc(doc(db, "admin/config")));
  await assertFails(setDoc(doc(db, "referrals/reward-1"), { amount: 100 }));
});
