// Full local route and embedded PostgreSQL integration. Run under network sandbox.
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const db=new PGlite();await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');await db.exec(await readFile('docs/flashcards-learning-release/migration.sql','utf8'));await db.exec(await readFile('docs/flashcards-learning-release/retention-12-months.sql','utf8'));
const users=Object.fromEntries(['a','b','c','d','u'].map((x,i)=>[`token-${x}`,`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`]));
const vocabulary={nouns:['cat','cut','dog','plane'],verbs:['play'],adjectives:['color'],phonics:[],prepositions:[]};
let failWithdrawOnce=false, failSnapshotOnce=false;
const mock=createServer(async(req,res)=>{try {
 res.setHeader('access-control-allow-origin','http://127.0.0.1:3194');res.setHeader('access-control-allow-credentials','true');res.setHeader('access-control-allow-headers','*');res.setHeader('access-control-allow-methods','GET,POST,OPTIONS');if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 const url=new URL(req.url,'http://127.0.0.1:3199');let body='';for await(const chunk of req)body+=chunk;let result;
 if(url.pathname==='/auth/v1/user') {const token=(req.headers.authorization||'').replace(/^Bearer /,'');if(!users[token]){res.writeHead(401,{'content-type':'application/json'});return res.end(JSON.stringify({msg:'invalid'}))}result={id:users[token],aud:'authenticated',role:'authenticated',email:`${token}@fixture.invalid`,email_confirmed_at:token==='token-u'?null:'2026-01-01T00:00:00Z',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};}
 else if(url.pathname.startsWith('/rest/v1/rpc/')) {const name=url.pathname.split('/').pop(), args=body?JSON.parse(body):{};if(name==='flashcard_learning_snapshot' && failSnapshotOnce){failSnapshotOnce=false;res.writeHead(503,{'content-type':'application/json'});return res.end(JSON.stringify({message:'synthetic outage'}))}if(name==='flashcard_learning_withdraw' && failWithdrawOnce){failWithdrawOnce=false;res.writeHead(503,{'content-type':'application/json'});return res.end(JSON.stringify({message:'synthetic outage'}))}const names={flashcard_learning_record:['p_actor','p_kind','p_original','p_suggested','p_decision','p_granted'],flashcard_learning_snapshot:[],flashcard_learning_withdraw:['p_actors','p_has_grant'],flashcard_learning_expire:[]}[name];if(!names)throw Error('unknown rpc');const values=names.map(n=>args[n]);const placeholders=names.map((_,i)=>`$${i+1}`).join(',');const rows=(await db.query(`select * from public.${name}(${placeholders})`,values)).rows;result=name==='flashcard_learning_snapshot'?rows:rows[0]?.[name]??null;}
 else if(url.pathname.startsWith('/rest/v1/')) {result=(vocabulary[url.pathname.split('/').pop()]||[]).map((lemma,i)=>({id:`fixture-${i}`,lemma,themes:['fixture'],theme:'fixture',image_id:null}));}
 else {res.writeHead(404);return res.end()}
 res.writeHead(200,{'content-type':'application/json','content-range':'0-9/10'});res.end(JSON.stringify(result));
 }catch(e){res.writeHead(500,{'content-type':'application/json'});res.end(JSON.stringify({message:e.message}))}});
await new Promise(resolve=>mock.listen(3199,'127.0.0.1',resolve));
const base='http://127.0.0.1:3194', secret=Buffer.alloc(32,7).toString('base64url');
const env={PATH:process.env.PATH,HOME:'/tmp',NEXT_TELEMETRY_DISABLED:'1',CLASSENDO_ENV:'test',NEXT_PUBLIC_CLASSENDO_ENV:'test',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:3199',NEXT_PUBLIC_SUPABASE_ANON_KEY:'synthetic-anon',SUPABASE_SERVICE_ROLE_KEY:'synthetic-service',NEXT_PUBLIC_APP_URL:base,NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED:'true',FLASHCARD_LEARNING_ENABLED:'true',FLASHCARD_LEARNING_HMAC_SECRET:secret,CRON_SECRET:'fixture-cron-secret'};
let server;let logs='';
async function start() {server=spawn('./node_modules/.bin/next',['dev','--webpack','-p','3194','-H','127.0.0.1'],{env,stdio:['ignore','pipe','pipe']});server.stdout.on('data',d=>logs+=d);server.stderr.on('data',d=>logs+=d);for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('server exited '+logs);try{if((await fetch(base+'/flashcards/learning')).ok)return}catch{}await delay(200)}throw Error('server not ready '+logs)}
async function stop(){if(!server||server.exitCode!==null)return;server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve))}
let cookie='classendo-analytics-consent=accepted-v2';
async function post(token,body,extra={}){return fetch(base+'/flashcards/learning',{method:'POST',headers:{origin:base,'content-type':'application/json',cookie,...(token?{authorization:`Bearer ${token}`}:{ }),...extra},body:JSON.stringify(body)});}
const pair={decision:'accept',pairs:[{original:'caat',suggested:'cat'}]};
try {
 await start();
 const grantResponse=await fetch(base+'/flashcards/learning/consent',{method:'POST',headers:{origin:base,cookie}});assert.equal(grantResponse.status,204);const grantCookie=grantResponse.headers.get('set-cookie').split(';')[0];cookie+=`; ${grantCookie}`;
 assert.equal((await post('token-a',pair,{cookie:''})).status,403);assert.equal((await post('token-a',pair,{dnt:'1'})).status,403);assert.equal((await post('token-a',pair,{'sec-gpc':'1'})).status,403);assert.equal((await post('token-a',pair,{origin:'https://attacker.invalid'})).status,403);
 assert.equal((await post('token-a',{decision:'reject',pairs:[...pair.pairs,{original:'doog',suggested:'dog'}]})).status,400);
 assert.equal((await post('token-a',{decision:'accept',pairs:[{original:'private',suggested:'cat'}]})).status,400);
 assert.notEqual((await post('invalid-token',pair)).status,204);assert.equal((await post('token-u',pair)).status,204);assert.equal(Number((await db.query("select count(*) as n from public.flashcard_learning_votes where actor_kind='account'")).rows[0].n),0);
 assert.equal((await post('token-a',pair,{cookie:cookie.replace(/([a-f0-9])$/,(x)=>x==='0'?'1':'0')})).status,403);
 assert.equal((await post('token-a',pair,{cookie:'classendo-analytics-consent=accepted-v2'})).status,403);
 let guestCookie='';for(let i=0;i<5;i++){const response=await post(null,pair);assert.equal(response.status,204);if(i===0)guestCookie=response.headers.get('set-cookie').split(';')[0];}
 const guestCount=Number((await db.query("select count(*) as n from public.flashcard_learning_votes where actor_kind='guest'")).rows[0].n);
 assert.equal((await fetch(base+'/flashcards/learning',{method:'DELETE',headers:{origin:base,cookie:guestCookie}})).status,204);
 assert.equal(Number((await db.query("select count(*) as n from public.flashcard_learning_votes where actor_kind='guest'")).rows[0].n),guestCount-1);
 assert.deepEqual((await (await fetch(base+'/flashcards/learning')).json()).pairs,[]);
 for(const token of ['token-a','token-b'])assert.equal((await post(token,pair)).status,204);
 assert.deepEqual((await (await fetch(base+'/flashcards/learning')).json()).pairs,[]);
 assert.equal((await post('token-c',pair)).status,204);
 assert.deepEqual((await (await fetch(base+'/flashcards/learning')).json()).pairs,[{original:'caat',suggested:'cat',verdict:'promote'}]);
 await stop();await start();assert.equal((await (await fetch(base+'/flashcards/learning')).json()).pairs.length,1);
 assert.equal((await fetch(base+'/flashcards/learning',{method:'DELETE',headers:{origin:base,authorization:'Bearer token-a'}})).status,204);
 assert.deepEqual((await (await fetch(base+'/flashcards/learning')).json()).pairs,[]);
 // A delayed request carrying the pre-withdrawal grant must not restore a vote.
 assert.equal((await post('token-a',pair)).status,204);assert.deepEqual((await (await fetch(base+'/flashcards/learning')).json()).pairs,[]);
 await delay(10);const regrant=await fetch(base+'/flashcards/learning/consent',{method:'POST',headers:{origin:base,cookie:'classendo-analytics-consent=accepted-v2'}});assert.equal(regrant.status,204);cookie=`classendo-analytics-consent=accepted-v2; ${regrant.headers.get('set-cookie').split(';')[0]}`;
 assert.equal((await post('token-a',pair)).status,204);assert.equal((await (await fetch(base+'/flashcards/learning')).json()).pairs.length,1);
 assert.equal((await fetch(base+'/api/cron/flashcard-learning')).status,401);
 assert.equal((await fetch(base+'/api/cron/flashcard-learning',{headers:{authorization:'Bearer fixture-cron-secret'}})).status,200);
 const browser=await chromium.launch({headless:true}), context=await browser.newContext();
 try {
  await context.route('**/*',route=>{const u=new URL(route.request().url());return ['http:','https:'].includes(u.protocol)&&!['localhost','127.0.0.1'].includes(u.hostname)?route.abort():route.continue()});
  const account={id:users['token-a'],aud:'authenticated',role:'authenticated',email:'teacher@fixture.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
  await context.addInitScript(({account})=>{const exp=Math.floor(Date.now()/1000)+86400;localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:'token-a',refresh_token:'fixture-only',expires_at:exp,expires_in:86400,token_type:'bearer',user:account}))},{account});
  const page=await context.newPage();await page.goto(base+'/flashcards');const banner=page.getByRole('complementary',{name:'Cookie preferences'});await banner.waitFor();
  const firstWithdrawal=page.waitForResponse(r=>r.url()===base+'/flashcards/learning'&&r.request().method()==='DELETE');await banner.getByRole('button',{name:'Reject non-essential'}).click();assert.equal((await firstWithdrawal).status(),204);
  let submitted=0;page.on('request',r=>{if(r.url()===base+'/flashcards/learning'&&r.method()==='POST')submitted++});
  const input=page.getByRole('textbox',{name:'Search flashcards'});await input.fill('doog');await page.getByRole('button',{name:'Search',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Check your search'});await dialog.waitFor();await dialog.getByRole('button',{name:'Use suggestions'}).click();await page.waitForTimeout(350);assert.equal(submitted,0);assert.equal(Number((await db.query("select count(*) as n from public.flashcard_learning_votes where original='doog'")).rows[0].n),0);
  await page.getByRole('button',{name:'Legal & site info'}).click();await page.getByRole('button',{name:'Cookie preferences'}).click();await banner.waitFor();await banner.getByRole('button',{name:'Accept analytics'}).click();await page.getByRole('button',{name:'Close legal and site information'}).click();
  await input.fill('doog');await page.getByRole('button',{name:'Search',exact:true}).click();await dialog.waitFor();const feedback=page.waitForResponse(r=>r.url()===base+'/flashcards/learning'&&r.request().method()==='POST');await dialog.getByRole('button',{name:'Use suggestions'}).click();assert.equal((await feedback).status(),204);
  assert.equal(Number((await db.query("select count(*) as n from public.flashcard_learning_votes where original='doog' and actor_kind='account'")).rows[0].n),1);
  await page.getByRole('button',{name:'Legal & site info'}).click();await page.getByRole('button',{name:'Cookie preferences'}).click();await banner.waitFor();failWithdrawOnce=true;const withdrawal=page.waitForResponse(r=>r.url()===base+'/flashcards/learning'&&r.request().method()==='DELETE');await banner.getByRole('button',{name:'Reject non-essential'}).click();assert.equal((await withdrawal).status(),503);
  assert.equal(Number((await db.query("select count(*) as n from public.flashcard_learning_votes where original='doog'")).rows[0].n),1);
  const retry=page.waitForResponse(r=>r.url()===base+'/flashcards/learning'&&r.request().method()==='DELETE');await page.reload();assert.equal((await retry).status(),204);
  assert.equal(Number((await db.query("select count(*) as n from public.flashcard_learning_votes where original='doog'")).rows[0].n),0);
  assert.equal((await post('token-b',{decision:'accept',pairs:[{original:'doog',suggested:'dog'}]})).status,204);failSnapshotOnce=true;
  await input.fill('doog');const snapshotFailure=page.waitForResponse(r=>r.url()===base+'/flashcards/learning'&&r.request().method()==='GET');await page.getByRole('button',{name:'Search',exact:true}).click();assert.equal((await snapshotFailure).status(),503);await dialog.waitFor();
 } finally {await context.close();await browser.close()}
 // A previously aggregated suggestion must itself remain eligible for feedback.
 for(let i=200;i<203;i++)await db.query('select public.flashcard_learning_record($1,$2,$3,$4,$5,now())',[i.toString(16).padStart(64,'0'),'account','cot','cat','accept']);
 // Invalidate the process cache after seeding only synthetic rows.
 assert.equal((await post('token-b',{decision:'accept',pairs:[{original:'doog',suggested:'dog'}]})).status,204);
 assert.equal((await post('token-d',{decision:'accept',pairs:[{original:'cot',suggested:'cat'}]})).status,204);
 assert.equal(Number((await db.query("select count(*) as n from public.flashcard_learning_votes where original='cot'")).rows[0].n),4);
 console.log('PASS local persistent route: consent, authentication, tampering, guest cap, thresholds, restart, withdrawal and cleanup');
} finally {await stop();await new Promise(resolve=>mock.close(resolve));await db.close()}
