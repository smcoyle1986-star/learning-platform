import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { stagingTestCredentials } from "./helpers/staging-test-account.mjs";
const base=process.env.CLASSENDO_STAGING_URL ?? "https://classendo-staging-73n3kj76w-classendo.vercel.app";
if(!/^https:\/\/classendo-staging-[a-z0-9]+-classendo\.vercel\.app$/.test(base)) throw Error("Verified staging deployment URL required.");
const cookie=(await readFile(process.env.CLASSENDO_STAGING_COOKIE_FILE,"utf8")).match(/^set-cookie: _vercel_jwt=([^;\r\n]+)/im)?.[1];assert(cookie);
const browser=await chromium.launch(),c=await browser.newContext({viewport:{width:1440,height:900}});
await c.addCookies([{name:"_vercel_jwt",value:cookie,url:base,secure:true,httpOnly:true,sameSite:"Lax"}]);
const p=await c.newPage();
async function handoff() {
 await p.goto(base+"/flashcards");
 await p.getByRole("button",{name:/Preview six cards/}).first().click();
 await p.getByText("Use this 6-card lesson",{exact:true}).first().click();
 await p.goto(base+"/lessons");
 await p.getByRole("button",{name:/Generate Lesson Plan/i}).first().click();
 await p.getByText("Lesson timeline",{exact:true}).waitFor();
 await p.locator("article").filter({has:p.getByRole("button",{name:"Replace",exact:true})}).first().getByRole("button",{name:"Edit",exact:true}).click();
 await p.getByRole("button",{name:"Log in",exact:true}).click();
 await p.getByRole("button",{name:"Keep and continue"}).click();
 const {email,password}=stagingTestCredentials("free");
 await p.getByLabel("Email address",{exact:true}).fill(email);await p.getByLabel("Password",{exact:true}).fill(password);
 await p.getByRole("button",{name:"Log in",exact:true}).click();
 await p.getByRole("heading",{name:"Open your guest lesson?"}).waitFor({timeout:45000});
 await p.getByRole("button",{name:"Open lesson"}).click();
 await p.getByText("Lesson timeline",{exact:true}).waitFor();
}
try {
 await handoff();
 await p.getByRole("tab",{name:"Teacher Notes"}).click();
 await p.getByRole("heading",{name:"Teacher notes",exact:true}).locator("..").getByRole("button",{name:"Edit"}).click();
 await p.getByLabel("Section text").fill("Phase 4C account draft recovery sentinel");
 await p.getByRole("button",{name:"Save changes"}).click();
 await p.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith("classendo-lesson-plan-draft:v2:")&&localStorage.getItem(k)?.includes("Phase 4C account draft recovery sentinel")));
 await p.locator("details").filter({has:p.getByRole("button",{name:"Sign out",includeHidden:true})}).locator("summary").click();
 await p.getByRole("button",{name:"Sign out",exact:true}).click();
 await p.waitForURL(u=>u.pathname==="/");
 await handoff();
 const backup=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith("classendo-lesson-plan-recovery:v1:")).map(k=>localStorage.getItem(k)));
 assert(backup.some(x=>x?.includes("Phase 4C account draft recovery sentinel")));
 console.log("PASS consent-based handoff preserves existing account draft in recovery history");
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith("classendo-lesson-plan-draft:v2:"))||"{}")));
 const before=await state();
 const reject=p.getByRole("button",{name:"Reject non-essential"});
 if(await reject.isVisible()) await reject.click();
 let confirmation=false;p.on("dialog",async d=>{confirmation=true;await d.accept();});
 const buttons=p.locator("article").filter({has:p.getByRole("button",{name:"Replace",exact:true})}).getByRole("button",{name:"Replace",exact:true});
 for(let i=0;i<await buttons.count()&&!confirmation;i++){
  const responsePromise=p.waitForResponse(r=>r.url().includes("/api/lesson-plans/activity"),{timeout:30000});
  await buttons.nth(i).click();
  const response=await responsePromise;assert.equal(response.status(),200);
  const result=await response.json();
  if(result.stage) {await p.getByRole("button",{name:"Undo",exact:true}).waitFor();await p.waitForTimeout(500);}
 }
 const after=await state();
 assert(confirmation,"Expected compatible replacement confirmation");
 assert.notDeepEqual(after.stages,before.stages);
 assert(Array.isArray(after.recommendedTools)&&typeof after.materials==="string");
 await p.getByRole("button",{name:"Undo",exact:true}).click();
 console.log("PASS Free replacement confirmation and undo");
} finally {await c.close();await browser.close();}
