import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { signInStagingTestAccount } from "./helpers/staging-test-account.mjs";
const base=process.env.CLASSENDO_STAGING_URL ?? "https://classendo-staging-73n3kj76w-classendo.vercel.app";
if(!/^https:\/\/classendo-staging-[a-z0-9]+-classendo\.vercel\.app$/.test(base)) throw Error("Verified staging deployment URL required.");
const cookie=(await readFile(process.env.CLASSENDO_STAGING_COOKIE_FILE,"utf8")).match(/^set-cookie: _vercel_jwt=([^;\r\n]+)/im)?.[1];assert(cookie);
const browser=await chromium.launch(),contexts=[];
async function page(kind) {
 const c=await browser.newContext();contexts.push(c);
 await c.addCookies([{name:"_vercel_jwt",value:cookie,url:base,secure:true,httpOnly:true,sameSite:"Lax"}]);
 const p=await c.newPage();await signInStagingTestAccount(p,kind,base);return p;
}
async function api(p,path,method="GET",body) {
 return p.evaluate(async({path,method,body})=>{
  const r=await fetch(path,{method,headers:{"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
  return {status:r.status,data:await r.json()};
 },{path,method,body});
}
let free,planId;
try {
 const owner=await page("premium");free=await page("free");
 const original=(await api(owner,"/api/lesson-plans/saves?q=Phase%204C%20QA%20vocabulary")).data.items.find(p=>p.name==="Phase 4C QA vocabulary");assert(original);
 const snapshot=(await api(owner,"/api/lesson-plans/saves/"+original.id)).data.snapshot;
 assert.equal((await api(free,"/api/billing/access")).data.premiumAccessSource,"complimentary");
 const id=randomUUID();planId=id;
 const created=await api(free,"/api/lesson-plans/saves","POST",{id,name:"Phase 4C expiry test",snapshot});assert.equal(created.status,200);
 console.log("PASS real complimentary save; waiting for grant expiry");
 let expired=false;
 for(let i=0;i<45;i++){
  await new Promise(r=>setTimeout(r,5000));
  if(!(await api(free,"/api/billing/access")).data.isPremium){expired=true;break;}
 }
 assert(expired,"Grant did not expire within test window");
 const read=await api(free,"/api/lesson-plans/saves/"+id);assert.equal(read.status,200);
 assert.equal((await api(free,"/api/lesson-plans/saves/"+id,"PATCH",{revision:read.data.revision,snapshot})).status,403);
 assert.equal((await api(free,"/api/lesson-plans/saves","POST",{id:randomUUID(),name:"Denied",snapshot})).status,403);
 await free.goto(base+"/dashboard?view=lesson-plans");
 await free.getByText("Your saved plans are safe. View and download them anytime. Upgrade to save new plans or save changes to existing plans.").waitFor();
 assert.equal((await api(free,"/api/lesson-plans/saves/"+id,"DELETE",{revision:read.data.revision})).status,200);planId=null;
 assert.equal((await api(free,"/api/billing/access")).data.dashboardSaveLimit,6);
 console.log("PASS expired Premium read, write denial and delete");
} finally {
 if(free&&planId) {const p=await api(free,"/api/lesson-plans/saves/"+planId).catch(()=>null);if(p?.status===200) await api(free,"/api/lesson-plans/saves/"+planId,"DELETE",{revision:p.data.revision}).catch(()=>{});}
 for(const c of contexts) await c.close();await browser.close();
}
