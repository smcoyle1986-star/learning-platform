// Synthetic loopback preview only; a new browser context never changes the user's session.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3200', browser=await chromium.launch({headless:true}), context=await browser.newContext();
await context.addInitScript(()=>localStorage.setItem('classendo-cookie-consent',JSON.stringify({analytics:false,decidedAt:new Date().toISOString(),version:2})));
await context.addCookies([{name:'classendo-analytics-declined',value:'yes',url:base}]);
try {
 const page=await context.newPage(),errors=[],outside=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&!['127.0.0.1','localhost'].includes(u.hostname))outside.push(u.origin)});
 await page.goto(base+'/flashcards');const input=page.getByRole('textbox',{name:'Search flashcards'}),search=page.getByRole('button',{name:'Search',exact:true}),dialog=page.getByRole('dialog',{name:'Check your search'});
 const cases=[
  ['cat dog plane','cat, dog, plane','3. plane'],
  ['cat, dog plane cat','cat, dog, plane, cat','4. cat'],
  ['cattt dog, plaane','cat, dog, plane','3. plane'],
  ['cattt dog plaane','cat, dog, plane','3. plane'],
  ['dog school bus cat','dog, school bus, cat','3. cat'],
 ];
 for(const [query,corrected,last] of cases){
  await input.fill(query);await search.click();await dialog.waitFor();assert.equal(await input.inputValue(),query);assert.equal(await dialog.count(),1);
  if(query==='cattt dog, plaane'){const content=await dialog.innerText();assert.match(content,/cattt dog[\s\S]*cat, dog/);assert.match(content,/plaane[\s\S]*plane/)}
  await dialog.getByRole('button',{name:'Use suggestions'}).click();await page.getByRole('heading',{name:last,exact:true}).waitFor();assert.equal(await input.inputValue(),corrected);
 }
 const query='cattt dog, plaane';await input.fill(query);await search.click();await dialog.waitFor();await dialog.getByRole('button',{name:'Edit search'}).click();await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Search flashcards');assert.equal(await input.inputValue(),query);
 await search.click();await dialog.waitFor();await dialog.getByRole('button',{name:'Search as entered'}).click();await page.getByRole('heading',{name:'1. cattt dog'}).waitFor();assert.equal(await input.inputValue(),query);
 for(const [query,last] of [['dog, school bus, cat','3. cat'],['brush your teeth, eat dinner','2. eat dinner'],['unfamiliar creature','1. unfamiliar creature'],['colour','1. colour']]){
  await input.fill(query);await search.click();await page.getByRole('heading',{name:last}).waitFor();assert.equal(await dialog.count(),0,query);assert.equal(await input.inputValue(),query);
 }
 const group=page.locator('[data-testid=flashcard-search-groups]');assert.match(await group.innerText(),/Possible matches/);assert.match(await group.innerText(),/color/);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('PASS list-wide review, phrase priority, variants, no modal for valid inputs, order and explicit consent');
}finally{await context.close();await browser.close()}
