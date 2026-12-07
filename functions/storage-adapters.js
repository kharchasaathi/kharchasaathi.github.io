"use strict";

const {
  S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand,
  DeleteObjectCommand
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const crypto = require("node:crypto");

const PROVIDERS = Object.freeze(["r2", "b2", "s3"]);
const MAX_OBJECT_BYTES = 25 * 1024 * 1024;
const URL_TTL_SECONDS = 300;

function required(value, name) {
  const text = String(value || "").trim();
  if (!text) throw new Error(name + " is not configured.");
  return text;
}

function buildProviderConfig(provider, values) {
  if (!PROVIDERS.includes(provider)) throw new Error("Unsupported storage provider.");
  if (provider === "r2") {
    const accountId = required(values.r2AccountId, "R2_ACCOUNT_ID");
    return {
      provider, bucket: required(values.r2Bucket, "R2_BUCKET"),
      region: "auto", endpoint: "https://" + accountId + ".r2.cloudflarestorage.com",
      credentials: {
        accessKeyId: required(values.r2AccessKeyId, "R2_ACCESS_KEY_ID"),
        secretAccessKey: required(values.r2SecretAccessKey, "R2_SECRET_ACCESS_KEY")
      }
    };
  }
  if (provider === "b2") {
    const region = required(values.b2Region, "B2_REGION");
    return {
      provider, bucket: required(values.b2Bucket, "B2_BUCKET"),
      region, endpoint: "https://s3." + region + ".backblazeb2.com",
      credentials: {
        accessKeyId: required(values.b2AccessKeyId, "B2_ACCESS_KEY_ID"),
        secretAccessKey: required(values.b2SecretAccessKey, "B2_SECRET_ACCESS_KEY")
      }
    };
  }
  return {
    provider, bucket: required(values.s3Bucket, "AWS_S3_BUCKET"),
    region: required(values.s3Region, "AWS_REGION"),
    credentials: values.s3AccessKeyId && values.s3SecretAccessKey
      ? { accessKeyId: values.s3AccessKeyId, secretAccessKey: values.s3SecretAccessKey }
      : undefined
  };
}

function createStorageClient(config) {
  return new S3Client({
    region: config.region,
    ...(config.endpoint ? { endpoint: config.endpoint, forcePathStyle: false } : {}),
    ...(config.credentials ? { credentials: config.credentials } : {})
  });
}

function validateUid(uid) {
  const value = String(uid || "");
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) throw new Error("Invalid account identity.");
  return value;
}

function createObjectKey(uid, objectId, fileName) {
  const safeUid = validateUid(uid);
  const safeId = String(objectId || "");
  if (!/^[a-f0-9-]{36}$/i.test(safeId)) throw new Error("Invalid object identifier.");
  const safeName = String(fileName || "file").normalize("NFKC")
    .replace(/[^A-Za-z0-9._-]/g, "_").replace(/\.{2,}/g, "_").replace(/^\.+/, "").slice(0, 120) || "file";
  return "users/" + safeUid + "/" + safeId + "/" + safeName;
}

function assertOwnedObjectKey(uid, key) {
  const safeUid = validateUid(uid);
  const value = String(key || "");
  if (!value.startsWith("users/" + safeUid + "/") || value.includes("..") || value.startsWith("/")) {
    throw new Error("Object does not belong to the signed-in account.");
  }
  return value;
}

function newObjectId() { return crypto.randomUUID(); }

async function createUploadUrl(config, key, contentType, sizeBytes) {
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_OBJECT_BYTES) {
    throw new Error("File size must be between 1 byte and 25 MB.");
  }
  if (!/^(image\/(jpeg|png|webp)|application\/(pdf|json)|text\/(plain|csv))$/i.test(contentType)) {
    throw new Error("This file type is not allowed.");
  }
  const client = createStorageClient(config);
  const command = new PutObjectCommand({
    Bucket: config.bucket, Key: key, ContentType: contentType, ContentLength: sizeBytes,
    Metadata: { "ks-managed": "true" }
  });
  const url = await getSignedUrl(client, command, { expiresIn: URL_TTL_SECONDS });
  return { url, expiresIn: URL_TTL_SECONDS };
}

async function createDownloadUrl(config, key, fileName) {
  const client = createStorageClient(config);
  const command = new GetObjectCommand({
    Bucket: config.bucket, Key: key,
    ResponseContentDisposition: 'attachment; filename="' + String(fileName || "download").replace(/["\\\r\n]/g, "_") + '"'
  });
  return getSignedUrl(client, command, { expiresIn: URL_TTL_SECONDS });
}

async function inspectObject(config, key) {
  const client = createStorageClient(config);
  const result = await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }));
  return { sizeBytes: Number(result.ContentLength || 0), contentType: result.ContentType || "", sha256: result.Metadata?.sha256 || null };
}

async function deleteObject(config, key) {
  const client = createStorageClient(config);
  await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
}

async function replicateObject(sourceConfig, targetConfig, sourceKey, targetKey) {
  const source = createStorageClient(sourceConfig);
  const target = createStorageClient(targetConfig);
  const response = await source.send(new GetObjectCommand({ Bucket: sourceConfig.bucket, Key: sourceKey }));
  const bytes = Buffer.from(await response.Body.transformToByteArray());
  if (bytes.length > MAX_OBJECT_BYTES) throw new Error("Backup copy exceeds the current 25 MB managed-object limit.");
  const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
  await target.send(new PutObjectCommand({
    Bucket: targetConfig.bucket, Key: targetKey, Body: bytes,
    ContentLength: bytes.length, ContentType: response.ContentType || "application/octet-stream",
    Metadata: { "ks-managed": "backup-copy", "source-provider": sourceConfig.provider, sha256 }
  }));
  const verified = await inspectObject(targetConfig, targetKey);
  if (verified.sizeBytes !== bytes.length || verified.sha256 !== sha256) throw new Error("Backup copy verification failed.");
  return { sizeBytes: bytes.length, contentType: response.ContentType || "application/octet-stream", sha256 };
}

module.exports = {
  PROVIDERS, MAX_OBJECT_BYTES, URL_TTL_SECONDS, buildProviderConfig, createObjectKey,
  assertOwnedObjectKey, newObjectId, createUploadUrl, createDownloadUrl,
  inspectObject, deleteObject, replicateObject
};
