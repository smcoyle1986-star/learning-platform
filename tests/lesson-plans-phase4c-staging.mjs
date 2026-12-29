import { chromium } from "playwright";
import { readFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { stagingTestCredentials, signInStagingTestAccount } from "./helpers/staging-test-account.mjs";

const base=process.env.CLASSENDO_STAGING_URL ?? "https://classendo-staging-73n3kj76w-classendo.vercel.app";
if(!/^https:\/\/classendo-staging-[a-z0-9]+-classendo\.vercel\.app$/.test(base)) throw Error("Verified staging deployment URL required.");
const cookieFile=process.env.CLASSENDO_STAGING_COOKIE_FILE;
if(!cookieFile) throw Error("Supply the authorised staging session cookie file.");
const headers=await readFile(cookieFile,"utf8");
const cookie=headers.match(/^set-cookie: _vercel_jwt=([^;\r\n]+)/im)?.[1];
if(!cookie) throw Error("Missing authorised staging cookie.");
const out="/Users/Sean/.codex/visualizations/2026/12/29/01a2c078-d8ca-7e41-a711-d30d99b93b1e/phase-4c";
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
async function context(viewport={width:1440,height:900}) {
 const c=await browser.newContext({viewport,acceptDownloads:true});
 await c.addCookies([{name:"_vercel_jwt",value:cookie,url:base,secure:true,httpOnly:true,sameSite:"Lax"}]);
 return c;
}
async function rejectCookies(p) {
 const b=p.getByRole("button",{name:"Reject non-essential"});
 if(await b.isVisible()) await b.click();
}
async function guestPlan(p) {
 await p.goto(base+"/flashcards");
 await p.getByRole("button",{name:/Preview six cards/}).first().click();
 await p.getByText("Use this 6-card lesson",{exact:true}).first().click();
 await p.goto(base+"/lessons");
 await p.getByRole("button",{name:/Generate Lesson Plan/i}).first().click();
 await p.getByText("Lesson timeline",{exact:true}).waitFor({timeout:30000});
}
async function activity(p,action) {
 return p.locator("article").filter({has:p.getByRole("button",{name:"Replace",exact:true})}).first().getByRole("button",{name:action,exact:true});
}
async function loginFromPrompt(p,kind) {
 await (await activity(p,"Edit")).click();
 await p.getByRole("heading",{name:"Make this lesson your own"}).waitFor();
 await p.getByRole("button",{name:"Log in",exact:true}).click();
 await p.getByRole("button",{name:"Keep and continue"}).click();
 await p.getByLabel("Email address",{exact:true}).waitFor();
 const {email,password}=stagingTestCredentials(kind);
 await p.getByLabel("Email address",{exact:true}).fill(email);
 await p.getByLabel("Password",{exact:true}).fill(password);
 await p.getByRole("button",{name:"Log in",exact:true}).click();
 await p.getByRole("heading",{name:"Open your guest lesson?"}).waitFor({timeout:45000});
 await p.getByRole("button",{name:"Open lesson"}).click();
 await p.getByText("Lesson timeline",{exact:true}).waitFor();
}
async function edit(p,text) {
 await (await activity(p,"Edit")).click();
 const d=p.getByRole("dialog",{name:"Edit activity"});
 await d.getByLabel("Teacher instructions").fill(text);
 await d.getByRole("button",{name:"Save changes"}).click();
 await d.waitFor({state:"hidden"});
}
async function pdf(p) {
 const responsePromise=p.waitForResponse(r=>r.url().includes("/api/lesson-plans/export-pdf"),{timeout:30000});
 const downloadPromise=p.waitForEvent("download",{timeout:60000}).catch(()=>null);
 await p.getByRole("button",{name:"Download PDF"}).click();
 const response=await responsePromise;
 if(!response.ok()) {
  const error=await response.json();
  assert.match(error.error,/PDF export is disabled in staging until browser egress is isolated/);
  return "blocked by existing staging PDF safety control";
 }
 const d=await downloadPromise;if(!d) throw Error("No PDF download");
 const bytes=await readFile(await d.path());assert.equal(bytes.subarray(0,5).toString(),"%PDF-");return bytes.length;
}
let free, premium;
try {
 const g=await context();const gp=await g.newPage();await guestPlan(gp);
 await rejectCookies(gp);
 await (await activity(gp,"Replace")).click();
 await gp.getByRole("heading",{name:"Make this lesson your own"}).waitFor();
 await gp.screenshot({path:out+"/guest-prompt.png"});
 await gp.getByRole("button",{name:"Not now"}).click();
 console.log("Guest PDF result",await pdf(gp));
 gp.on("dialog",d=>d.accept());
 await gp.getByRole("button",{name:/Generate Lesson Plan/i}).first().click();
 await gp.getByText("Lesson timeline",{exact:true}).waitFor();
 await loginFromPrompt(gp,"free");free=g;
 await edit(gp,"Phase 4C synthetic teacher instructions");
 gp.once("dialog",d=>d.accept());
 await (await activity(gp,"Replace")).click();
 await gp.waitForTimeout(1500);
 console.log("Free editing and replacement completed");
 const pr=await context();const pp=await pr.newPage();await guestPlan(pp);
 await loginFromPrompt(pp,"premium");premium=pr;
 await edit(pp,"Phase 4C saved teacher instructions");
 await pp.getByRole("tab",{name:"Teacher Notes"}).click();
 await pp.getByRole("heading",{name:"Teacher notes",exact:true}).locator("..").getByRole("button",{name:"Edit"}).click();
 await pp.getByLabel("Section text").fill("Phase 4C synthetic notes");
 await pp.getByRole("button",{name:"Save changes"}).click();
 await pp.getByRole("button",{name:"Save plan",exact:true}).click();
 await pp.getByLabel("Plan name").fill("Phase 4C QA vocabulary");
 await pp.getByRole("dialog").getByRole("button",{name:"Save plan"}).click();
 await pp.getByText("Lesson plan saved.",{exact:true}).waitFor({timeout:30000});
 await pp.goto(base+"/dashboard?view=lesson-plans");
 await pp.getByText("Phase 4C QA vocabulary",{exact:true}).waitFor({timeout:30000});
 console.log("Collection metadata",await pp.locator("article").first().innerText());
 await pp.screenshot({path:out+"/my-page-desktop.png"});
 await pp.getByRole("textbox",{name:"Search lesson plans"}).fill("Phase 4C QA vocabulary");
 await pp.getByRole("link",{name:"Open plan"}).click();
 await pp.getByRole("heading",{name:"Open saved plan?"}).waitFor();
 await pp.getByRole("button",{name:"Open lesson"}).click();
 await pp.getByText("Lesson timeline",{exact:true}).waitFor();
 await pp.getByRole("button",{name:"Expand all"}).click();
 await pp.getByText("Phase 4C saved teacher instructions",{exact:true}).waitFor();
 await pp.getByRole("tab",{name:"Teacher Notes"}).click();
 await pp.getByText("Phase 4C synthetic notes",{exact:true}).waitFor();
 console.log("Premium saved content reopened without regeneration");
 console.log("Saved PDF result",await pdf(pp));
 await pp.getByRole("button",{name:"Save changes"}).click();
 await pp.getByRole("dialog").getByRole("button",{name:"Update plan"}).click();
 await pp.getByText("Lesson plan saved.",{exact:true}).waitFor();
 console.log("Premium update completed");
} finally {
 if(free) await free.close();
 if(premium) await premium.close();
 await browser.close();
}
