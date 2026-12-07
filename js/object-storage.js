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

  function callable(name){
    return firebase.app().functions("asia-south1").httpsCallable(name);
  }

  async function list(){
    const user = currentUser();
    const snapshot = await window.db.collection("users").doc(user.uid)
      .collection("storageObjects").orderBy("createdAt","desc").limit(100).get();
    return snapshot.docs.map(doc=>({ objectId:doc.id, ...doc.data() }));
  }

  async function upload(file){
    currentUser();
    if(!file || !(file instanceof Blob)) throw new Error("Choose a valid file.");
    if(file.size < 1 || file.size > MAX_FILE_BYTES) throw new Error("File size must be between 1 byte and 25 MB.");
    if(!ALLOWED_TYPES.has(String(file.type||"").toLowerCase())) throw new Error("This file type is not supported.");
    const prepared = await callable("createStorageUploadUrl")({
      fileName:file.name || "file", contentType:file.type, sizeBytes:file.size
    });
    const result = prepared.data;
    const response = await fetch(result.uploadUrl,{
      method:"PUT", headers:{"Content-Type":file.type}, body:file
    });
    if(!response.ok) throw new Error("File upload failed. Please retry.");
    const finalized = await callable("finalizeStorageUpload")({objectId:result.objectId});
    if(!finalized.data?.success) throw new Error("Uploaded file could not be verified.");
    return {objectId:result.objectId,sizeBytes:finalized.data.sizeBytes};
  }

  async function download(objectId){
    currentUser();
    const result = await callable("createStorageDownloadUrl")({objectId});
    if(!result.data?.downloadUrl) throw new Error("A download link could not be created.");
    return result.data.downloadUrl;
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
