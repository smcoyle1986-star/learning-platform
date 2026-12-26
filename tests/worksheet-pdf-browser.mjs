// Isolated end-to-end PDF test. No production credentials, accounts or Storage are used.
// Run with: node tests/worksheet-pdf-browser.mjs
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const fixturePort = 3398;
const appPort = 3399;
const fixtureOrigin = `http://127.0.0.1:${fixturePort}`;
const appOrigin = `http://localhost:${appPort}`;
const userId = "00000000-0000-4000-8000-000000000222";
const user = { id: userId, aud: "authenticated", role: "authenticated", email: "pdf-test@example.invalid", app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-01-01T00:00:00Z", email_confirmed_at: "2026-01-01T00:00:00Z" };
const words = ["chair","desk","eraser","glue","marker","notebook","paper","pen","pencil case","pencil","ruler","scissors"];
const assetRoot = resolve("public/resources/classroom-12-card-lesson-pack-beginner-esl");
const cards = words.map((word, index) => ({ id: String(index), word, image: `${fixtureOrigin}/art/${encodeURIComponent(word)}.png` }));
const token = `e30.${Buffer.from(JSON.stringify({sub:userId,exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")}.test`;
const session = { access_token: token, refresh_token: "fixture", expires_at: Math.floor(Date.now()/1000)+3600, expires_in:3600, token_type:"bearer", user };
const fixture = createServer(async (req, res) => {
  const url = new URL(req.url, fixtureOrigin);
  if (url.pathname.startsWith("/art/")) {
    const word = decodeURIComponent(url.pathname.slice(5)).replace(/\.png$/, "");
    if (!words.includes(word)) { res.writeHead(404).end(); return; }
    res.writeHead(200, {"Content-Type":"image/png"}).end(await readFile(resolve(assetRoot, word+".png")));
    return;
  }
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", appOrigin);
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204).end(); return; }
  if (url.pathname === "/auth/v1/user") { res.end(JSON.stringify(user)); return; }
  if (url.pathname === "/rest/v1/user_subscriptions") {
    res.end(JSON.stringify({user_id:userId,subscription_tier:"premium",subscription_status:"active"})); return;
  }
  if (url.pathname.startsWith("/rest/v1/")) { res.end("[]"); return; }
  res.writeHead(404).end("{}");
});
await new Promise((resolve, reject) => { fixture.once("error", reject); fixture.listen(fixturePort, "127.0.0.1", resolve); });
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR,
  NODE_ENV: "development", CLASSENDO_ENV: "local", NEXT_PUBLIC_CLASSENDO_ENV: "local",
  NEXT_PUBLIC_SUPABASE_URL: fixtureOrigin, NEXT_PUBLIC_SUPABASE_ANON_KEY: "fixture-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "fixture-service-key", NEXT_PUBLIC_APP_URL: appOrigin,
  FLASHCARD_LEARNING_ENABLED: "false", NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED: "false",
};
const server = spawn("./node_modules/.bin/next", ["dev","-p",String(appPort)], { env, stdio: ["ignore","pipe","pipe"] });
let output = "";
server.stdout.on("data", chunk => { output += chunk; });
server.stderr.on("data", chunk => { output += chunk; });
let browser, page;
try {
  let ready = false;
  for (let i=0;i<60;i++) {
    if (server.exitCode !== null) throw Error("Local server exited: "+output.slice(-2500));
    try { if ((await fetch(appOrigin+"/api/ping")).ok) { ready=true; break; } } catch {}
    await delay(1000);
  }
  assert.ok(ready, "Local server did not start");
  browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH || (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : undefined)});
  const context = await browser.newContext({acceptDownloads:true, extraHTTPHeaders:{DNT:"1"}});
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    return [appOrigin, fixtureOrigin].includes(url.origin) || ["data:","blob:"].includes(url.protocol)
      ? route.continue() : route.abort();
  });
  await context.addCookies([{name:"sb-127-auth-token",value:"base64-"+Buffer.from(JSON.stringify(session)).toString("base64url"),url:appOrigin}]);
  await context.addInitScript(({userId,cards}) => {
    localStorage.setItem(`classendo-account-v2:${userId}:initialized`,"1");
    localStorage.setItem(`classendo-account-v2:${userId}:classendo-lesson-tray`,JSON.stringify(cards));
  }, {userId,cards});
  page = await context.newPage();
  await page.goto(appOrigin+"/worksheets", {waitUntil:"domcontentloaded",timeout:60000});
  await page.getByRole("button",{name:"Matching",exact:true}).waitFor({timeout:60000});
  const privacy = page.getByRole("button",{name:"Reject non-essential"});
  await privacy.waitFor({timeout:15000});
  await privacy.click();
  for (const type of ["Matching","Crossword"]) {
    await page.getByRole("button",{name:type,exact:true}).click();
    const help = page.getByRole("button",{name:"Got it"});
    await help.waitFor({timeout:15000});
    await help.click();
    const [response, download] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith("/api/worksheets/export-pdf") && r.request().method()==="POST", {timeout:90000}),
      page.waitForEvent("download",{timeout:90000}),
      page.getByRole("button",{name:"Export PDF"}).click({timeout:15000}),
    ]);
    if (response.status() !== 200) throw Error(`PDF response ${response.status()}: ${(await response.text()).slice(0,200)}`);
    assert.match(response.headers()["content-type"],/application\/pdf/);
    assert.equal(await download.failure(),null);
    const bytes = await readFile(await download.path());
    const serverBytes = await response.body();
    assert.deepEqual(bytes,serverBytes,"Downloaded bytes must match the complete response");
    assert.equal(bytes.subarray(0,5).toString(),"%PDF-");
    const text = bytes.toString("latin1");
    assert.ok(text.trimEnd().endsWith("%%EOF"),"Missing PDF EOF");
    const xref = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(text);
    assert.ok(xref && Number(xref[1]) < bytes.length,"Invalid PDF cross-reference");
    const pages = (text.match(/\/Type\s*\/Page\b/g)||[]).length;
    assert.ok(pages > 0,"PDF has no pages");
    // When Poppler is installed, also have an independent PDF parser open the download.
    const parsed = spawnSync("pdfinfo", [await download.path()], {encoding:"utf8"});
    if (!parsed.error) {
      assert.equal(parsed.status, 0, parsed.stderr);
      assert.match(parsed.stdout, /Pages:\s+[1-9]\d*/);
    } else if (parsed.error.code !== "ENOENT") throw parsed.error;
    console.log(`PASS ${type}: ${bytes.length} complete bytes, ${pages} pages`);
  }
  const diagnostics = [...output.matchAll(/worksheet-pdf-diagnostic (\{[^\n]+\})/g)]
    .map(match => JSON.parse(match[1]));
  assert.equal(diagnostics.length, 2, "Each export should produce one diagnostic record");
  for (const record of diagnostics) {
    assert.deepEqual(Object.keys(record).sort(), ["elapsedMs", "outcome", "pdfBytes", "resourceAfter", "resourceBefore", "signals", "stages"]);
    assert.equal(record.outcome, "response-prepared");
    assert.ok(record.pdfBytes > 0 && record.resourceBefore.nodeRssBytes > 0 && record.resourceAfter.nodeRssBytes > 0);
    assert.deepEqual(record.signals, [], "Normal browser close must not be reported as a crash");
    for (const snapshot of [record.resourceBefore, record.resourceAfter]) {
      assert.deepEqual(Object.keys(snapshot).sort(), ["cgroupCurrentBytes", "cgroupOom", "cgroupOomKill", "nodeRssBytes", "temporaryFreeBytes"]);
      assert.ok(Object.values(snapshot).every(value => value === null || (Number.isSafeInteger(value) && value >= 0)));
    }
    assert.ok(record.stages.some(stage => stage.stage === "print" && stage.failed === false));
    assert.ok(record.stages.every(stage => Object.keys(stage).sort().join(",") === "failed,ms,stage"));
  }
  await context.close();
} catch (error) {
  if (page) console.error((await page.locator("body").innerText().catch(()=>"")).slice(-5000));
  console.error(output.slice(-3000));
  throw error;
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  fixture.close();
}
