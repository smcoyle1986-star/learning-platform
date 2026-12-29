import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { signInStagingTestAccount } from "./helpers/staging-test-account.mjs";
const base=process.env.CLASSENDO_STAGING_URL ?? "https://classendo-staging-73n3kj76w-classendo.vercel.app";
if(!/^https:\/\/classendo-staging-[a-z0-9]+-classendo\.vercel\.app$/.test(base)) throw Error("Verified staging deployment URL required.");
const cookie=(await readFile(process.env.CLASSENDO_STAGING_COOKIE_FILE,"utf8")).match(/^set-cookie: _vercel_jwt=([^;\r\n]+)/im)?.[1];assert(cookie);
const browser=await chromium.launch(),c=await browser.newContext();let id,revision,p;
await c.addCookies([{name:"_vercel_jwt",value:cookie,url:base,secure:true,httpOnly:true,sameSite:"Lax"}]);
async function api(path,method="GET",body) {
 return p.evaluate(async({path,method,body})=>{
  const r=await fetch("/api/lesson-plans/"+path,{method,headers:{"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
  return {status:r.status,data:await r.json()};
 },{path,method,body});
}
try {
 p=await c.newPage();await signInStagingTestAccount(p,"premium",base);
 const list=await api("saves?q=Phase%204C%20QA%20vocabulary");
 const source=list.data.items.find(x=>x.name==="Phase 4C QA vocabulary");assert(source);
 const snapshot=(await api("saves/"+source.id)).data.snapshot;
 snapshot.lesson.cards[0].image="/resources/unavailable-qa-image.png";
 snapshot.lesson.cards[0].creator_image_id=null;
 snapshot.draft.recommendedTools.push({kind:"game",id:"removed-qa-game",label:"Unavailable QA game",reason:"Synthetic missing resource check"});
 id=randomUUID();const saved=await api("saves","POST",{id,name:"Phase 4C missing reference test",snapshot});assert.equal(saved.status,200);revision=saved.data.revision;
 await p.goto(base+"/lessons?savedPlan="+id);
 await p.getByRole("heading",{name:"Open saved plan?"}).waitFor();
 await p.getByRole("button",{name:"Open lesson"}).click();
 await p.getByRole("tab",{name:"Vocabulary"}).click();
 await p.getByText("Image unavailable",{exact:true}).first().waitFor({timeout:30000});
 await p.getByRole("tab",{name:"Lesson Plan"}).click();
 await p.getByRole("button",{name:/Unavailable QA game/}).click();
 await p.getByText("See guidance",{exact:true}).click();
 await p.getByText("This resource is no longer available. Your lesson instructions are still here.",{exact:true}).waitFor();
 console.log("PASS missing image fallback and unavailable resource protection");
} finally {
 if(p&&id&&revision) await api("saves/"+id,"DELETE",{revision}).catch(()=>{});
 await c.close();await browser.close();
}
