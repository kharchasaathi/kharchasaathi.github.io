// Local tests only. No real keys, D1 binding or outbound network here.
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import worker from "../src/index.js";
import {base64url} from "../src/challenges.js";

export const address = {email:"fixture+ks03@gmail.com",uid:"synthetic"};
export const project = "kharchasaathi-main";

export function memoryDatabase() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema.sql",import.meta.url),"utf8"));
  const DB = {
    prepare(sql) {
      const stmt=db.prepare(sql);
      return {first:async()=>stmt.get(),bind:(...args)=>({
        first:async()=>stmt.get(...args), all:()=>({results:stmt.all(...args)})
      })};
    },
    async batch(stmts) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const rows=stmts.map(stmt=>stmt.all());
        db.exec("COMMIT");return rows;
      } catch (e) {db.exec("ROLLBACK");throw e;}
    }
  };
  return {db,DB};
}

export function seedDelivery(db) {
  const add=db.prepare("INSERT INTO otp_rate_limits VALUES (?,1,?)");
  for(const name of ["started","simulation.status","delivery.status","finished"])
    add.run("p3.check.1."+name,name.endsWith("status")?200:1);
  add.run("p3.pilot."+crypto.randomUUID(),1);
}

const site="https://kharchasaathi.in";
export function post(env,body={},options={}) {
  const {token,path="/api/email-otp/send",origin=site,base=site,type="application/json"}=options;
  return worker.fetch(new Request(base+path, {method:"POST",
    headers:{"Content-Type":type,"Origin":origin,Authorization:token?"Bearer "+token:"","CF-Connecting-IP":"192.0.2.1"},
    body:JSON.stringify(body)}),env);
}

export async function testSigner() {
  const keys=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
  const jwk=await crypto.subtle.exportKey("jwk",keys.publicKey);
  const now=Math.floor(Date.now()/1000);
  const encode=data=>base64url(new TextEncoder().encode(JSON.stringify(data)));
  async function sign(extra={}) {
    const jwt=encode({alg:"RS256",kid:"fixture"})+"."+encode({sub:address.uid,iss:"https://securetoken.google.com/"+project,
      aud:project,email:address.email,email_verified:false,auth_time:now-5,iat:now-1,exp:now+600,
      firebase:{sign_in_provider:"password"},...extra});
    return jwt+"."+base64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",keys.privateKey,new TextEncoder().encode(jwt)));
  }
  return {jwk:{...jwk,kid:"fixture"},sign};
}
