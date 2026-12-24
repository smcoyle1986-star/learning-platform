import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3300';
if(new URL(base).hostname!=='127.0.0.1')throw Error('Loopback fixture only');
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1600,height:950}});
const page=await context.newPage();
try{
 await page.goto(base+'/flashcards');let reject=page.getByRole('button',{name:'Reject non-essential'});if(await reject.isVisible())await reject.click();
 const input=page.getByRole('textbox',{name:'Search flashcards'}),search=page.getByRole('button',{name:'Search',exact:true});
 await input.fill('cta dgo aple');await search.click();let modal=page.getByRole('dialog');await modal.getByText('cat, dog, apple',{exact:false}).waitFor();await modal.getByRole('button',{name:'Edit search'}).click();assert.equal(await input.inputValue(),'cta dgo aple');assert.equal(await input.evaluate(el=>document.activeElement===el),true);
 await search.click();modal=page.getByRole('dialog');await modal.getByRole('button',{name:'Use suggestions'}).click();await page.getByRole('heading',{name:'1. cat'}).waitFor();await page.getByRole('heading',{name:'2. dog'}).waitFor();await page.getByRole('heading',{name:'3. apple'}).waitFor();
 await input.fill('apple, dog');await search.click();await page.getByRole('heading',{name:'1. apple'}).waitFor();const group=page.getByRole('heading',{name:'1. apple'}).locator('..');const tiles=group.locator('[aria-pressed], [data-search-create-index]');assert.equal(await tiles.count(),4);const boxes=await Promise.all((await tiles.all()).map(x=>x.boundingBox()));assert.ok(boxes.every(b=>b&&Math.abs(b.y-boxes[0].y)<2));assert.ok(boxes.every(b=>b.width>=128));
 await input.fill('bigger');await search.click();await page.getByText('Possible matches — check before selecting').waitFor();
 await page.setViewportSize({width:390,height:844});await page.reload();await input.fill('apple, dog');await search.click();await page.getByRole('heading',{name:'1. apple'}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.goto(base+'/flashcards/classroom');assert.equal(await page.getByRole('button',{name:/View Lesson Tray/}).count(),0);
 console.log('PASS combined correction confirmation, four-tile desktop group, mobile layout and active Classroom visibility');
}finally{await context.close();await browser.close();}
