import { chromium } from "playwright";
import assert from "node:assert/strict";
const base="http://localhost:3198";
const browser=await chromium.launch();
const context=await browser.newContext();
const page=await context.newPage();
page.on("dialog",d=>d.accept());
const notes=()=>page.getByPlaceholder("Differentiation ideas, classroom notes, follow-up tasks, or reminders.");
async function signIn(email){
 await page.goto(base+"/login");
 await page.getByLabel("Email address",{exact:true}).fill(email);
 await page.getByLabel("Password",{exact:true}).fill("synthetic");
 await page.getByRole("button",{name:"Log in",exact:true}).click();
 await page.waitForURL(u=>u.pathname!=="/login");
 await page.goto(base+"/lessons");
}
async function signOut(){
 await page.getByRole("button",{name:"Open navigation menu"}).click();
 await Promise.all([page.waitForURL(u=>u.pathname==="/"),page.getByText("Log out",{exact:true}).click()]);
 await page.waitForLoadState("load");
}
try {
 await page.goto(base+"/flashcards");
 const reject=page.getByRole("button",{name:"Reject non-essential"});if(await reject.isVisible())await reject.click();
 await page.getByText("Use this 6-card lesson",{exact:true}).first().click();
 await page.goto(base+"/lessons");
 await page.getByText("6 cards ready for planning and printables").waitFor();
 await notes().fill("Guest isolated note");
 await page.waitForFunction(()=>sessionStorage.getItem("classendo-guest-lesson-plan-draft")?.includes("Guest isolated note"));
 await page.evaluate(()=>localStorage.setItem("classendo-lesson-plan-draft",JSON.stringify({title:"Unowned legacy sentinel"})));
 await signIn("a@example.test");
 await page.getByRole("button",{name:/Synthetic A 3 cards/}).waitFor();
 assert.equal(await page.evaluate(async()=> (await (await fetch("/api/billing/access")).json()).isPremium),false);
 assert.equal(await notes().inputValue(),"");
 await page.getByRole("button",{name:/Synthetic A 3 cards/}).click();
 await notes().fill("Account A isolated note");
 await page.waitForFunction(()=>localStorage.getItem("classendo-lesson-plan-draft:v2:11111111-1111-4111-8111-111111111111")?.includes("Account A isolated note"));
 await page.locator("summary").filter({hasText:"Customise lesson"}).click();
 await page.getByRole("button",{name:"40 min",exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem("classendo-lesson-plan-draft:v2:11111111-1111-4111-8111-111111111111")||"{}").pendingPreferences?.durationMinutes===40);
 // Expire the synthetic session and assert that the real browser client
 // refreshes it while retaining the same account-scoped draft.
 const countBefore=await page.evaluate(async()=> (await (await fetch("http://localhost:3199/fixture/refresh-count")).json()).count);
 const authCookie=(await context.cookies()).find(c=>c.name==="sb-127-auth-token");
 assert(authCookie?.value.startsWith("base64-"));
 const session=JSON.parse(Buffer.from(authCookie.value.slice(7),"base64url").toString());
 session.expires_at=Math.floor(Date.now()/1000)-1;
 const tokenParts=session.access_token.split(".");
 const claims=JSON.parse(Buffer.from(tokenParts[1],"base64url").toString());
 claims.exp=session.expires_at;
 tokenParts[1]=Buffer.from(JSON.stringify(claims)).toString("base64url");
 session.access_token=tokenParts.join(".");
 authCookie.value="base64-"+Buffer.from(JSON.stringify(session)).toString("base64url");
 await context.addCookies([authCookie]);
 await page.reload();
 await page.waitForFunction(async before=> (await (await fetch("http://localhost:3199/fixture/refresh-count")).json()).count>before,countBefore,{timeout:15000});
 await page.getByRole("button",{name:/Synthetic A 3 cards/}).waitFor();
 assert.equal(await notes().inputValue(),"Account A isolated note");
 await page.getByRole("status").getByText(/Settings changed/).waitFor();
 const afterRefresh=await page.evaluate(()=>JSON.parse(localStorage.getItem("classendo-lesson-plan-draft:v2:11111111-1111-4111-8111-111111111111")));
 assert.equal(afterRefresh.preferences.durationMinutes,50);
 assert.equal(afterRefresh.pendingPreferences.durationMinutes,40);
 await signOut();
 await signIn("b@example.test");
 await page.getByRole("button",{name:/Synthetic B 3 cards/}).waitFor();
 assert.equal(await page.evaluate(async()=> (await (await fetch("/api/billing/access")).json()).isPremium),true);
 assert.equal(await page.getByRole("button",{name:/Synthetic A 3 cards/}).count(),0);
 assert.equal(await notes().inputValue(),"");
 await page.getByRole("button",{name:/Synthetic B 3 cards/}).click();
 await notes().fill("Account B isolated note");
 await page.waitForFunction(()=>localStorage.getItem("classendo-lesson-plan-draft:v2:22222222-2222-4222-8222-222222222222")?.includes("Account B isolated note"));
 await signOut();
 await signIn("a@example.test");
 await page.getByRole("button",{name:/Synthetic A 3 cards/}).waitFor();
 assert.equal(await notes().inputValue(),"Account A isolated note");
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("classendo-lesson-plan-draft")).title),"Unowned legacy sentinel");
 console.log("PASS sequential synthetic account isolation, guest separation, legacy preservation, refresh and reload");
} finally {await context.close();await browser.close();}
