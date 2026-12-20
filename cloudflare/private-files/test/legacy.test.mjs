import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
const src=readFileSync(new URL("../../../js/object-storage.js",import.meta.url),"utf8");
const id="a2a332d7-e928-4121-96e1-5fe903c6bf20";
const href="https://bucket.account.r2.cloudflarestorage.com/users/A/"+id+"/file.pdf?X-Amz-Expires=300&X-Amz-Signature="+"b".repeat(64);
function run(handler,send=()=>assert.fail()){
  const window={auth:{currentUser:{uid:"A"}}};
  const firebase={app:()=>({functions:()=>({httpsCallable:name=>async data=>({data:await handler(name,window,data)})})})};
  vm.runInNewContext(src,{window,firebase,URL,Blob,fetch:send});
  return window.KSObjectStorage;
}
test("legacy links require the supported host, correct owner/object path and bounded expiry",async()=>{
  const get=url=>run(()=>({downloadUrl:url})).download(id);
  assert.equal(await get(href),href);
  for(const bad of [href.replace("https:","http:"),href.replace("users/A","users/B"),
    href.replace(".com/",".com.example.test/"),href.replace("300&","900&"),
    href.replace(id,"other"),href.split("?")[0],href.replace("bucket.","user@bucket.")]){
    await assert.rejects(get(bad));
  }
});
test("legacy transfer stops at account boundaries and never sends credentials on a redirect",async()=>{
  const file=new Blob(["pdf"],{type:"application/pdf"});
  const transfer=run((name,w)=>{
    if(name==="createStorageUploadUrl")return {uploadUrl:href,objectId:id};
    return {success:true,sizeBytes:3};
  },async(url,options)=>{
    assert.equal(url,href);assert.equal(options.credentials,"omit");assert.equal(options.redirect,"error");
    assert.equal(options.referrerPolicy,"no-referrer");
    return {ok:true};
  });
  assert.equal((await transfer.upload(file)).objectId,id);
  const stale=run((name,w)=>{w.auth.currentUser={uid:"B"};return {uploadUrl:href,objectId:id};});
  await assert.rejects(stale.upload(file),/Account changed/);
});
