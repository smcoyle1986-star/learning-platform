import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { signInStagingTestAccount } from "./helpers/staging-test-account.mjs";
const base=process.env.CLASSENDO_STAGING_URL ?? "https://classendo-staging-73n3kj76w-classendo.vercel.app";
if(!/^https:\/\/classendo-staging-[a-z0-9]+-classendo\.vercel\.app$/.test(base)) throw Error("Verified staging deployment URL required.");
const cookie=(await readFile(process.env.CLASSENDO_STAGING_COOKIE_FILE,"utf8")).match(/^set-cookie: _vercel_jwt=([^;\r\n]+)/im)?.[1];assert(cookie);
const out="/Users/Sean/.codex/visualizations/2026/12/29/01a2c078-d8ca-7e41-a711-d30d99b93b1e/phase-4c";
const browser=await chromium.launch();
async function context(viewport) {
 const c=await browser.newContext({viewport});await c.addCookies([{name:"_vercel_jwt",value:cookie,url:base,secure:true,httpOnly:true,sameSite:"Lax"}]);return c;
}
try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]) {
  const c=await context(viewport),p=await c.newPage();
  await p.goto(base+"/login");
  const reject=p.getByRole("button",{name:"Reject non-essential"});
  await reject.waitFor({state:"visible",timeout:5000}).then(()=>reject.click()).catch(()=>{});
  await signInStagingTestAccount(p,"premium",base);
  await p.goto(base+"/dashboard?view=lesson-plans");
  await p.getByText("Phase 4C QA vocabulary",{exact:true}).waitFor();
  const menu=p.getByRole("button",{name:"My Page menu"});
  if(viewport.width>1000) {
   assert.equal(await menu.isVisible(),false);
   await p.screenshot({path:out+"/my-page-desktop.png"});
   for(const name of ["My Resources","My Classes","Worksheets","My Lessons","Favorites","Archive"])
    assert(await p.getByRole("link",{name,exact:false}).first().isVisible(),name);
  } else {
   assert(await menu.isVisible());await p.screenshot({path:out+"/my-page-mobile.png"});
   await menu.click();await p.getByRole("dialog",{name:"My Page navigation"}).waitFor();
   assert(await p.getByRole("dialog",{name:"My Page navigation"}).getByRole("link",{name:"My Resources"}).isVisible());
   await p.screenshot({path:out+"/my-page-mobile-menu.png"});await p.getByRole("button",{name:"Close navigation"}).click();
  }
  for(const path of ["/dashboard/resources","/dashboard/classes","/dashboard?view=worksheets","/dashboard?view=lessons","/dashboard?view=favorites","/dashboard?view=archive","/flashcards","/flashcards/classroom","/games","/worksheets","/printables","/free-resources"]) {
   const r=await p.goto(base+path);assert(r&&r.status()<400,path);
   assert.equal(new URL(p.url()).hostname,new URL(base).hostname,path);
  }
  await c.close();console.log("PASS responsive and route smoke",viewport.width);
 }
} finally {await browser.close();}
