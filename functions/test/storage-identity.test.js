"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {verifiedStorageOwner}=require("../storage-identity");
const req={auth:{uid:"owner"},rawRequest:{headers:{authorization:"Bearer local"}}};
test("legacy object operations require a current verified owner, never the lease writer",async()=>{
  const fields={uid:"owner",email_verified:true};
  const check=claims=>verifiedStorageOwner(req,{verifyIdToken:async (token,verifyRevoked)=>{
    assert.equal(token,"local");assert.equal(verifyRevoked,true);return claims;
  }});
  assert.equal(await check(fields),"owner");
  assert.equal(await check({uid:"owner",phoneVerified:true}),"owner");
  for(const invalid of [{...fields,uid:"another"},{...fields,ksLeaseWriter:true},{uid:"owner"},{uid:"owner",email_verified:"yes"}]){
    assert.equal(await check(invalid),null);
  }
  assert.equal(await verifiedStorageOwner(req,{verifyIdToken:async()=>{throw Error("disabled");}}),null);
  assert.equal(await verifiedStorageOwner({auth:req.auth},{}),null);
});
