"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {authorizeOperation} = require("../admin-authorization");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../index.js"), "utf8");
const grant = {uid:"A",admin:true,lifetimeFree:true,entitlementSource:"live-admin-allowlist"};
const req = {auth:{uid:"A",token:{}},rawRequest:{headers:{authorization:"Bearer fixture"}},data:{uid:"A"}};
for (const action of ["activateAdminAccount","getStorageProviderStatus","backupStorageObject","restoreStorageObjectFromBackup"]){
  test(action+" requires a current matching decision every time", async()=>{
    const handler = source.split("exports."+action+" = onCall(")[1].split("exports.")[0];
    assert.ok(handler.includes('await requireLiveAdmin(request, "'+action+'")'));
    assert.doesNotMatch(handler,/token\?\.admin/);
    let calls = 0;
    const allow = async(url, options)=>{
      calls++;
      assert.equal(url,"https://kharchasaathi.in/api/admin-auth/authorize");
      assert.equal(options.redirect,"error");
      assert.equal(options.headers.Authorization,req.rawRequest.headers.authorization);
      return Response.json(grant);
    };
    assert.equal(await authorizeOperation({},action,allow),false);
    if (action.includes("StorageObject"))assert.equal(await authorizeOperation({...req,data:{uid:"B"}},action,allow),false);
    assert.equal(calls,0);
    assert.equal(await authorizeOperation(req,action,allow),true);
    const stale={...req,auth:{uid:"A",token:{admin:true}}};
    for(const response of [async()=>Response.json({...grant,uid:"B"}),async()=>Response.json({...grant,admin:false}),
      async()=>Response.json({...grant,entitlementSource:"profile"}),async()=>Response.json(grant,{status:403}),
      async()=>new Response("offline"),async()=>{throw new Error("network unavailable")}]) {
      assert.equal(await authorizeOperation(stale,action,response),false);
    }
    assert.equal(await authorizeOperation(stale,action,allow),true);
    assert.equal(calls,2);
  });
}
test("only the declared operations can use this boundary",async()=>{
  assert.equal(await authorizeOperation(req,"anything",async()=>Response.json(grant)),false);
  for(const name of ["createStorageUploadUrl","finalizeStorageUpload","createStorageDownloadUrl","deleteStoredObject"]){
    const src=source.split("exports."+name+" = onCall(")[1].split("exports.")[0];
    assert.match(src,/requireStorageUser\(request\)/);
    if(name!=="createStorageUploadUrl")assert.match(src,/ownerUid !== uid/);
  }
});

test("retired invitation callable gives one failure without reading the address, secrets or Firestore",async()=>{
  const vm=require("node:vm");
  const handlerSource=source.slice(source.indexOf("exports.checkAdminInvitation ="),
    source.indexOf("exports.activateAdminAccount ="));
  const sandbox={exports:{},onCall:(settings,fn)=>{
    assert.equal(settings.secrets,undefined);
    return fn;
  },HttpsError:class extends Error{
    constructor(code,message){super(message);this.code=code;}
  }};
  vm.runInNewContext(handlerSource,sandbox);
  for(const request of [undefined,{}, {get data(){throw Error("No email lookup expected");}},req]){
    await assert.rejects(sandbox.exports.checkAdminInvitation(request),{
      code:"failed-precondition",message:"Use the current Admin sign-in page."
    });
  }
});
