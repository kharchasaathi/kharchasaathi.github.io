"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildProviderConfig, createObjectKey, assertOwnedObjectKey, MAX_OBJECT_BYTES
} = require("./storage-adapters");

const base = {
  r2AccountId: "account123", r2Bucket: "ks-primary",
  r2AccessKeyId: "r2-key", r2SecretAccessKey: "r2-secret",
  b2Region: "us-west-004", b2Bucket: "ks-backup",
  b2AccessKeyId: "b2-key", b2SecretAccessKey: "b2-secret",
  s3Region: "ap-south-1", s3Bucket: "ks-archive", s3AccessKeyId: "aws-key", s3SecretAccessKey: "aws-secret"
};

test("R2 config uses Cloudflare S3 endpoint and auto region", () => {
  const c = buildProviderConfig("r2", base);
  assert.equal(c.region, "auto");
  assert.equal(c.endpoint, "https://account123.r2.cloudflarestorage.com");
  assert.equal(c.bucket, "ks-primary");
});

test("B2 config uses region-specific S3 endpoint", () => {
  const c = buildProviderConfig("b2", base);
  assert.equal(c.endpoint, "https://s3.us-west-004.backblazeb2.com");
  assert.equal(c.region, "us-west-004");
});

test("AWS S3 config uses the selected AWS region", () => {
  const c = buildProviderConfig("s3", base);
  assert.equal(c.region, "ap-south-1");
  assert.equal(c.endpoint, undefined);
  assert.deepEqual(c.credentials, { accessKeyId: "aws-key", secretAccessKey: "aws-secret" });
});

test("missing provider credentials fail closed", () => {
  assert.throws(() => buildProviderConfig("r2", { ...base, r2SecretAccessKey: "" }), /R2_SECRET_ACCESS_KEY/);
  assert.throws(() => buildProviderConfig("b2", { ...base, b2Bucket: "" }), /B2_BUCKET/);
  assert.throws(() => buildProviderConfig("s3", { ...base, s3Region: "" }), /AWS_REGION/);
  assert.throws(() => buildProviderConfig("s3", { ...base, s3SecretAccessKey: "" }), /AWS_SECRET_ACCESS_KEY/);
});

test("object keys are UID-scoped and filenames are sanitized", () => {
  const key = createObjectKey("uid_A-1", "4f1d5b7a-3d32-4e9a-8a91-2d13b3c4e5f6", "../../invoice #1.pdf");
  assert.equal(key, "users/uid_A-1/4f1d5b7a-3d32-4e9a-8a91-2d13b3c4e5f6/____invoice__1.pdf");
  assert.equal(assertOwnedObjectKey("uid_A-1", key), key);
  assert.throws(() => assertOwnedObjectKey("uid_B-2", key), /does not belong/);
  assert.throws(() => assertOwnedObjectKey("uid_A-1", "users/uid_A-1/../other"), /does not belong/);
});

test("managed file limit remains bounded", () => {
  assert.equal(MAX_OBJECT_BYTES, 25 * 1024 * 1024);
});

test("upload validation rejects unsupported MIME types before provider access", async () => {
  const { createUploadUrl } = require("./storage-adapters");
  await assert.rejects(() => createUploadUrl({}, "users/u/id/file.exe", "application/x-msdownload", 100), /file type is not allowed/);
});

test("upload validation rejects oversize files before provider access", async () => {
  const { createUploadUrl } = require("./storage-adapters");
  await assert.rejects(() => createUploadUrl({}, "users/u/id/file.pdf", "application/pdf", MAX_OBJECT_BYTES + 1), /25 MB/);
});
