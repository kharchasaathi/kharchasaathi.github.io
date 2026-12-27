import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const read=file=>readFileSync(new URL("../../../"+file,import.meta.url),"utf8");
const controller=[...read("signup.html").matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).join("\n");
function setup(enabled=false) {
  const nodes={},calls=[],signups=[];
  function node(key){
    if(!nodes[key])nodes[key]={value:"",style:{},addEventListener(type,fn){this[type]=fn;},closest(){return this;}};
    return nodes[key];
  }
  const channels=[Object.assign(node("email"),{value:"email",checked:true}),Object.assign(node("wa"),{value:"whatsapp"})];
  const context={URL,document:{querySelector:node,querySelectorAll:()=>channels,getElementById:node},
    setTimeout:()=>1,clearTimeout:()=>{},location:{origin:"https://app.test"},
    firebase:{app:()=>({functions:()=>({httpsCallable:()=>()=>assert.fail("unexpected phone request")})})},
    fsSignUp:async(...args)=>signups.push(args),
    fetch:async (url,opts)=>{calls.push({url,opts});return Response.json({success:true,verified:true,claimProof:"p".repeat(43)});}};
  context.window=context;
  const source=read("js/email-otp-config.js");
  vm.runInNewContext(enabled?source.replace('const approvedOrigin = "";','const approvedOrigin = "https://app.test";'):source,context);
  vm.runInNewContext(controller,context);
  node("#email").value="tester@example.test";node("#password").value=" input ";
  return {node,calls,signups,context};
}
test("unconfigured methods make no dispatch and no account",async()=>{
  const {node,calls,signups}=setup();
  assert.equal(node("wa").disabled,true);
  assert.equal(node("#sendEmailOtpBtn").disabled,true);
  await node("#sendEmailOtpBtn").click();
  await node("#sendOtpBtn").click();
  await node("#signupBtn").click();
  assert.equal(calls.length+signups.length,0);
});
test("email proof stays in memory and an address change cancels it",async()=>{
  const {node,calls,signups}=setup(true);
  await node("#sendEmailOtpBtn").click();
  node("#emailOtp").value="012345"; await node("#verifyEmailOtpBtn").click();
  assert.equal(calls.length,2);
  assert.deepEqual(calls.map(c=>c.url),["https://app.test/api/email-otp/send","https://app.test/api/email-otp/verify"]);
  assert.ok(calls.every(c=>c.opts.redirect==="error" && c.opts.cache==="no-store"));
  assert.equal(node("#emailOtp").value,"");
  node("#email").value="second@example.test";node("#email").input();
  node("#email").value="tester@example.test";await node("#signupBtn").click();
  assert.equal(signups.length,0);
});
test("one email channel passes the exact password, normalized address and proof once",async()=>{
  const {node,signups}=setup(true);
  await node("#sendEmailOtpBtn").click();
  node("#emailOtp").value="012345";await node("#verifyEmailOtpBtn").click();
  await node("#signupBtn").click();
  assert.deepEqual(signups,[["tester@example.test"," input ",null,"tester@example.test","p".repeat(43)]]);
});
test("only the selected HTTPS origin can use the same-site email path",()=>{
  const {context}=setup(true);
  assert.equal(context.ksEmailEndpoint(),"https://app.test/api/email-otp");
  for(const url of ["https://example.org","https://a.workers.dev.evil.test","http://a.workers.dev","https://x@a.workers.dev","https://a.workers.dev/?param=1"]){
    context.location.origin=url;
    assert.equal(context.ksEmailEndpoint(),"");
  }
});

test("delayed verification cannot bind after an address change",async()=>{
  const {node,signups,context}=setup(true);
  await node("#sendEmailOtpBtn").click();
  let resolve;
  context.fetch=()=>new Promise(done=>resolve=done);
  node("#emailOtp").value="012345";
  const pending=node("#verifyEmailOtpBtn").click();
  node("#email").value="other@example.test";
  node("#email").input();
  resolve(Response.json({verified:true,claimProof:"p".repeat(43)}));
  await pending;
  await node("#signupBtn").click();
  assert.equal(signups.length,0);
});
test("an invalid proof, including a non-string, cannot start account creation",async()=>{
  for(const proof of [null,"short",["p".repeat(43)]]){
    const {node,context,signups}=setup(true);
    await node("#sendEmailOtpBtn").click();
    context.fetch=async()=>Response.json({verified:true,claimProof:proof});
    node("#emailOtp").value="012345";
    await node("#verifyEmailOtpBtn").click();
    await node("#signupBtn").click();
    assert.equal(signups.length,0);
  }
});
