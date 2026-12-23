// Runs only against the disposable loopback preview, with an isolated browser context.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3200';const browser=await chromium.launch({headless:true});
const context=await browser.newContext();
await context.addInitScript(()=>localStorage.setItem('classendo-cookie-consent',JSON.stringify({analytics:false,decidedAt:new Date().toISOString(),version:2})));
await context.addCookies([{name:'classendo-analytics-declined',value:'yes',url:base}]);
try {
 const page=await context.newPage(),errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&!['127.0.0.1','localhost'].includes(u.hostname))external.push(u.origin)});
 await page.goto(base+'/flashcards');const input=page.getByRole('textbox',{name:'Search flashcards'}),search=page.getByRole('button',{name:'Search',exact:true}),dialog=page.getByRole('dialog',{name:'Check your search'});
 const query='dog, walk, eat, hospital, big, bigger, grow, caaat play jump';
 await input.fill(query);await search.click();await dialog.waitFor();assert.match(await dialog.innerText(),/caaat play jump[\s\S]*cat, play, jump/);assert.match(await dialog.innerText(),/spelling and missing commas/);
 await dialog.getByRole('button',{name:'Edit search'}).click();await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Search flashcards');assert.equal(await input.inputValue(),query);
 await search.click();await dialog.waitFor();await dialog.getByRole('button',{name:'Search as entered'}).click();await page.getByRole('heading',{name:'8. caaat play jump'}).waitFor();assert.equal(await input.inputValue(),query);
 await search.click();await dialog.waitFor();await dialog.getByRole('button',{name:'Use suggestions'}).click();await page.getByRole('heading',{name:'10. jump'}).waitFor();assert.equal(await input.inputValue(),'dog, walk, eat, hospital, big, bigger, grow, cat, play, jump');
 const second='caat dog, play, palne, go';
 await input.fill(second);await search.click();await dialog.waitFor();const text=await dialog.innerText();assert.match(text,/caat dog[\s\S]*cat, dog/);assert.match(text,/palne[\s\S]*plane/);assert.equal(await page.getByRole('dialog',{name:'Check your search'}).count(),1);
 await dialog.getByRole('button',{name:'Edit search'}).click();await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Search flashcards');assert.equal(await input.inputValue(),second);
 await search.click();await dialog.waitFor();await dialog.getByRole('button',{name:'Search as entered'}).click();await page.getByRole('heading',{name:'1. caat dog'}).waitFor();assert.equal(await input.inputValue(),second);
 await search.click();await dialog.waitFor();await dialog.getByRole('button',{name:'Use suggestions'}).click();await page.getByRole('heading',{name:'5. go'}).waitFor();assert.equal(await input.inputValue(),'cat, dog, play, plane, go');await page.getByRole('heading',{name:'4. plane'}).waitFor();
 await input.fill('school bus');await search.click();await page.getByRole('heading',{name:'1. school bus'}).waitFor();assert.equal(await dialog.count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS mixed spelling and commas, multiple suggestions, original and corrected searches, focus and preserved phrase');
}finally{await context.close();await browser.close()}
