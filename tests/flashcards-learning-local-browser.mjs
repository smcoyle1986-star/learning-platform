// Synthetic loopback fixture only. It intentionally does not contact staging or production.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3200';
const browser=await chromium.launch({headless:true});
const uuid={free:'00000000-0000-4000-8000-000000000111',premium:'00000000-0000-4000-8000-000000000222'};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function context(mode,consent){
 const ctx=await browser.newContext();
 await ctx.addInitScript(({mode,consent,id,token})=>{
  localStorage.setItem('classendo-fixture-mode',mode);
  localStorage.setItem('classendo-cookie-consent',JSON.stringify({analytics:consent,decidedAt:new Date().toISOString(),version:2}));
  if(id)localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:token,refresh_token:'fixture-only',expires_at:Math.floor(Date.now()/1000)+86400,expires_in:86400,token_type:'bearer',user:{id,aud:'authenticated',role:'authenticated',email:`${mode}@fixture.invalid`,app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}}));
 },{mode,consent,id:uuid[mode],token:uuid[mode]?`${encode({alg:'none',typ:'JWT'})}.${encode({sub:uuid[mode],exp:Math.floor(Date.now()/1000)+86400,role:'authenticated'})}.fixture`:null});
 if(!consent)await ctx.addCookies([{name:'classendo-analytics-declined',value:'yes',url:base}]);
 const page=await ctx.newPage(); await page.goto(base+'/flashcards'); await page.getByRole('textbox',{name:'Search flashcards'}).waitFor(); return {ctx,page};
}
const existing=await (await fetch(base+'/flashcards/learning')).json();
const choices=['elephant','rabbit','banana','pencil','eraser','ruler','chair','train','bike','happy','small','sleep','jump','apple'].flatMap(word=>[...word].map((letter,i)=>[word.slice(0,i)+letter+word.slice(i),word])).sort(()=>Math.random()-.5);
const available=choices.filter(([o,t])=>!existing.pairs.some(p=>p.original===o && p.suggested===t));
if(available.length<2)throw new Error('Fixture learning test has exhausted its synthetic pairs');
const [typo,target]=available[0], [acceptedTypo,acceptedTarget]=available[1];
async function reject(page){
 await page.getByRole('textbox',{name:'Search flashcards'}).fill(typo);
 await page.getByRole('button',{name:'Search',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Check your search'});await dialog.waitFor(); assert.match(await dialog.innerText(),new RegExp(`${typo}[\\s\\S]*${target}`));
 await dialog.getByRole('button',{name:'Search as entered'}).click();await page.getByRole('heading',{name:`1. ${typo}`}).waitFor();
}
try {
 const off=await context('free',false); let sent=0;off.page.on('request',r=>{if(r.url()===base+'/flashcards/learning'&&r.method()==='POST')sent++});await reject(off.page);await off.page.waitForTimeout(500);assert.equal(sent,0);await off.ctx.close();
 for(const mode of ['free','premium','guest']) {const {ctx,page}=await context(mode,true);let response=page.waitForResponse(r=>r.url()===base+'/flashcards/learning'&&r.request().method()==='POST');await reject(page);assert.equal((await response).status(),204);await ctx.close()}
 const reader=await context('guest',false);const pairs=await reader.page.evaluate(async()=> (await (await fetch('/flashcards/learning')).json()).pairs);assert.ok(pairs.some(p=>p.original===typo&&p.suggested===target&&p.verdict==='suppress'),JSON.stringify(pairs));
 await reader.page.getByRole('textbox',{name:'Search flashcards'}).fill(typo);await reader.page.getByRole('button',{name:'Search',exact:true}).click();await reader.page.getByRole('heading',{name:`1. ${typo}`}).waitFor();assert.equal(await reader.page.getByRole('dialog',{name:'Check your search'}).count(),0);await reader.ctx.close();
 for(const mode of ['free','premium','guest']) {const {ctx,page}=await context(mode,true);await page.getByRole('textbox',{name:'Search flashcards'}).fill(acceptedTypo);await page.getByRole('button',{name:'Search',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Check your search'});await dialog.waitFor();const response=page.waitForResponse(r=>r.url()===base+'/flashcards/learning'&&r.request().method()==='POST');await dialog.getByRole('button',{name:'Use suggestions'}).click();assert.equal((await response).status(),204);await page.getByRole('heading',{name:`1. ${acceptedTarget}`}).waitFor();await ctx.close()}
 const after=await (await fetch(base+'/flashcards/learning')).json();assert.ok(after.pairs.some(p=>p.original===acceptedTypo&&p.suggested===acceptedTarget&&p.verdict==='promote'));
 console.log('PASS consent, account and guest feedback, threshold, learned promotion and suppression in local fixture');
} finally {await browser.close()}
