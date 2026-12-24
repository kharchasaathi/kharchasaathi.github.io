/* =========================================================
   KHARCHASAATHI — PRIVATE OBJECT STORAGE CLIENT
   Firebase Auth identifies the UID; Cloud Functions sign all
   object operations. Never place provider credentials here.
========================================================= */
(function(){
  "use strict";

  const MAX_FILE_BYTES = 25 * 1024 * 1024;
  const ALLOWED_TYPES = new Set([
    "image/jpeg", "image/png", "image/webp",
    "application/pdf", "application/json", "text/plain", "text/csv"
  ]);

  function currentUser(){
    const user = window.auth?.currentUser;
    if(!user) throw new Error("Sign in before accessing files.");
    return user;
  }

  function sameSession(user){
    if(window.auth?.currentUser!==user) throw new Error("Account changed. Sign in again.");
  }

  function signedUrl(raw,user,id){
    if(typeof raw!=="string" || !/^[a-f0-9-]{36}$/i.test(id)) throw new Error("Invalid file request.");
    const url=new URL(raw);
    const host=url.hostname;
    const validHost=host.endsWith(".r2.cloudflarestorage.com") ||
      /(^|\.)s3[.-][a-z0-9-]+\.backblazeb2\.com$/.test(host) ||
      /(^|\.)s3([.-][a-z0-9-]+)?\.amazonaws\.com$/.test(host);
    const tail=url.pathname.split("/").slice(-4);
    const ttl=Number(url.searchParams.get("X-Amz-Expires"));
    if(url.protocol!=="https:" || !validHost || url.username || url.password || url.hash || url.port ||
       tail[0]!=="users" || tail[1]!==user.uid || tail[2]!==id || !/^[A-Za-z0-9_.-]+$/.test(tail[3]) ||
       !Number.isSafeInteger(ttl) || ttl<1 || ttl>300 ||
       !/^[0-9a-f]{64}$/i.test(url.searchParams.get("X-Amz-Signature")||"")){
      throw new Error("Unsafe or invalid file link.");
    }
    return raw;
  }

  function callable(name){
    const owner=currentUser();
    const fn=firebase.app().functions("asia-south1").httpsCallable(name);
    return async data=>{
      sameSession(owner);
      const response=await fn(data);
      sameSession(owner);
      return response;
    };
  }

  async function list(){
    const user = currentUser();
    const snapshot = await window.db.collection("users").doc(user.uid)
      .collection("storageObjects").orderBy("createdAt","desc").limit(100).get({source:"server"});
    sameSession(user);
    return snapshot.docs.map(doc=>({ ...doc.data(), objectId:doc.id }));
  }

  async function upload(file){
    const user=currentUser();
    if(!file || !(file instanceof Blob)) throw new Error("Choose a valid file.");
    if(file.size < 1 || file.size > MAX_FILE_BYTES) throw new Error("File size must be between 1 byte and 25 MB.");
    if(!ALLOWED_TYPES.has(String(file.type||"").toLowerCase())) throw new Error("This file type is not supported.");
    const prepared = await callable("createStorageUploadUrl")({
      fileName:file.name || "file", contentType:file.type, sizeBytes:file.size
    });
    const result = prepared.data;
    sameSession(user);
    const response = await fetch(signedUrl(result.uploadUrl,user,result.objectId),{
      redirect:"error",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",
      method:"PUT", headers:{"Content-Type":file.type}, body:file
    });
    if(!response.ok) throw new Error("File upload failed. Please retry.");
    sameSession(user);
    const finalized = await callable("finalizeStorageUpload")({objectId:result.objectId});
    if(!finalized.data?.success) throw new Error("Uploaded file could not be verified.");
    return {objectId:result.objectId,sizeBytes:finalized.data.sizeBytes};
  }

  async function download(objectId){
    const user=currentUser();
    const result = await callable("createStorageDownloadUrl")({objectId});
    if(!result.data?.downloadUrl) throw new Error("A download link could not be created.");
    sameSession(user);
    return signedUrl(result.data.downloadUrl,user,objectId);
  }

  async function remove(objectId){
    currentUser();
    const result = await callable("deleteStoredObject")({objectId});
    return result.data;
  }

  async function providerStatus(){
    currentUser();
    const result = await callable("getStorageProviderStatus")({});
    return result.data;
  }

  async function backup(objectId,targetProvider){
    const user=currentUser();
    const result=await callable("backupStorageObject")({
      uid:user.uid,objectId,targetProvider
    });
    return result.data;
  }

  async function restore(objectId,sourceProvider){
    const user=currentUser();
    const result=await callable("restoreStorageObjectFromBackup")({
      uid:user.uid,objectId,sourceProvider
    });
    return result.data;
  }

  window.KSObjectStorage = Object.freeze({list,upload,download,remove,providerStatus,backup,restore});
})();
