import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { signInStagingTestAccount } from "./helpers/staging-test-account.mjs";
const base=process.env.CLASSENDO_STAGING_URL ?? "https://classendo-staging-73n3kj76w-classendo.vercel.app";
if(!/^https:\/\/classendo-staging-[a-z0-9]+-classendo\.vercel\.app$/.test(base)) throw Error("Verified staging deployment URL required.");
const cookie=(await readFile(process.env.CLASSENDO_STAGING_COOKIE_FILE,"utf8")).match(/^set-cookie: _vercel_jwt=([^;\r\n]+)/im)?.[1];
if(!cookie) throw Error("Missing authorised staging session.");
const browser=await chromium.launch();
async function login(kind) {
 const c=await browser.newContext();await c.addCookies([{name:"_vercel_jwt",value:cookie,url:base,secure:true,httpOnly:true,sameSite:"Lax"}]);
 const p=await c.newPage();await signInStagingTestAccount(p,kind,base);
 await p.goto(base+"/dashboard?view=lesson-plans");
 return {c,p};
}
async function api(p,path,method="GET",body) {
 return p.evaluate(async({path,method,body})=>{
  const r=await fetch("/api/lesson-plans/"+path,{method,headers:{"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
  return {status:r.status,data:await r.json()};
 },{path,method,body});
}
let owner,other;const cleanup=[];
try {
 owner=await login("premium");other=await login("free");
 const list=await api(owner.p,"saves?q=Phase%204C%20QA%20vocabulary");assert.equal(list.status,200);
 const original=list.data.items.find(x=>x.name==="Phase 4C QA vocabulary");assert(original);
 const read=await api(owner.p,"saves/"+original.id);assert.equal(read.status,200);
 const snapshot=read.data.snapshot;
 const countBefore=await owner.p.evaluate(async()=>{const r=await fetch("/api/lessons");if(!r.ok)throw Error("Flashcard count unavailable");return (await r.json()).length;});
 assert.equal((await api(other.p,"saves/"+original.id)).status,404);
 assert.equal((await api(other.p,"saves","POST",{id:randomUUID(),name:"QA denied",snapshot})).status,403);
 const id=randomUUID(),name="Phase 4C QA lifecycle "+id.slice(0,8);
 const created=await api(owner.p,"saves","POST",{id,name,snapshot});assert.equal(created.status,200);cleanup.push(id);
 assert.deepEqual(created.data.snapshot,snapshot);
 const retry=await api(owner.p,"saves","POST",{id,name,snapshot});assert.equal(retry.status,200);assert.equal(retry.data.revision,1);
 const races=await Promise.all([api(owner.p,"saves/"+id,"PATCH",{revision:1,snapshot}),api(owner.p,"saves/"+id,"PATCH",{revision:1,snapshot})]);
 assert.deepEqual(races.map(x=>x.status).sort(),[200,409]);
 const renamed=await api(owner.p,"saves/"+id+"?rename=1","PATCH",{revision:2,name:name+" renamed"});assert.equal(renamed.status,200);
 assert.equal((await api(owner.p,"saves?q="+encodeURIComponent(name+" renamed"))).data.items.length,1);
 const copyId=randomUUID(),copy=await api(owner.p,"saves","POST",{id:copyId,name:name+" copy",snapshot});assert.equal(copy.status,200);cleanup.push(copyId);
 assert.deepEqual((await api(owner.p,"saves/"+copyId)).data.snapshot,snapshot);
 const missing=structuredClone(snapshot);missing.lesson.cards[0].image="/resources/unavailable-qa-image.png";
 const changed=await api(owner.p,"saves/"+copyId,"PATCH",{revision:1,snapshot:missing});assert.equal(changed.status,200);
 assert.equal((await api(owner.p,"saves/"+copyId)).data.snapshot.lesson.cards[0].word,snapshot.lesson.cards[0].word);
 const countAfter=await owner.p.evaluate(async()=>{const r=await fetch("/api/lessons");if(!r.ok)throw Error("Flashcard count unavailable");return (await r.json()).length;});
 assert.equal(countAfter,countBefore);
 assert.equal((await api(other.p,"saves")).status,200);
 console.log("PASS flashcard count unchanged by permanent plan operations");
 console.log("PASS real ownership isolation, Free write denial, exact snapshot, duplicate create, concurrent revision conflict, rename, search, copy and missing-image reference");
} finally {
 if(owner) for(const id of cleanup) {
  const item=await api(owner.p,"saves/"+id);
  if(item.status===200) assert.equal((await api(owner.p,"saves/"+id,"DELETE",{revision:item.data.revision})).status,200);
 }
 if(owner) await owner.c.close();if(other) await other.c.close();await browser.close();
}
