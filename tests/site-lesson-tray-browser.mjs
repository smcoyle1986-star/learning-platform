import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL || 'http://127.0.0.1:3300';
if (new URL(base).hostname !== '127.0.0.1') throw new Error('Loopback fixture only');
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900}});
const page=await context.newPage();
try {
 await page.goto(base+'/flashcards');
 const reject=page.getByRole('button',{name:'Reject non-essential'});if(await reject.isVisible())await reject.click();
 await page.getByRole('textbox',{name:'Search flashcards'}).fill('apple, dog');await page.getByRole('button',{name:'Search',exact:true}).click();
 await page.getByRole('heading',{name:'1. apple'}).waitFor();
 await page.getByRole('button',{name:/^apple, image 1/}).click();await page.getByRole('button',{name:'dog',exact:true}).click();
 assert.match(await page.getByRole('button',{name:/View Lesson Tray/}).getAttribute('aria-label'),/2 cards/);
 await page.goto(base+'/printables');
 const launch=page.getByRole('button',{name:/View Lesson Tray/});await launch.waitFor();assert.match(await launch.getAttribute('aria-label'),/2 cards/);
 await launch.click();let dialog=page.getByRole('dialog',{name:/Your lesson tray/});await dialog.waitFor();assert.equal(await dialog.locator('[aria-label^="Tray card"]').count(),2);
 await dialog.locator('[aria-label^="Tray card"]').first().focus();await page.keyboard.press('ArrowRight');
 await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem('classendo-guest-lesson-tray')||'[]')[0]?.word==='dog');
 page.once('dialog',d=>d.accept());await dialog.getByRole('button',{name:'Edit Lesson'}).click();await page.waitForURL('**/flashcards');
 await page.getByRole('button',{name:'Return to Print Cards'}).waitFor();assert.match(await page.getByRole('button',{name:/View Lesson Tray/}).getAttribute('aria-label'),/2 cards/);
 await page.getByRole('textbox',{name:'Search flashcards'}).fill('banana');await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('button',{name:'banana',exact:true}).click();
 await page.getByRole('button',{name:'Return to Print Cards'}).click();await page.waitForURL('**/printables');await page.getByRole('button',{name:'View Lesson Tray, 3 cards'}).waitFor();
 await page.goto(base+'/lessons');await page.getByText('3 cards ready for planning and printables').waitFor();await page.locator('textarea').first().fill('My saved lesson plan note');await page.waitForFunction(()=>sessionStorage.getItem('classendo-guest-lesson-plan-draft')?.includes('My saved lesson plan note'));
 await page.getByRole('button',{name:/View Lesson Tray/}).click();dialog=page.getByRole('dialog',{name:/Your lesson tray/});page.once('dialog',d=>d.accept());await dialog.getByRole('button',{name:'Edit Lesson'}).click();await page.waitForURL('**/flashcards');
 await page.getByRole('textbox',{name:'Search flashcards'}).fill('rabbit');await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('button',{name:'rabbit',exact:true}).click();await page.getByRole('button',{name:'Return to Lesson Plans'}).click();await page.waitForURL('**/lessons*');
 await page.waitForFunction(()=>!location.search.includes('resume_tray_edit'));assert.equal(await page.locator('textarea').first().inputValue(),'My saved lesson plan note');await page.getByRole('button',{name:'View Lesson Tray, 4 cards'}).waitFor();
 await page.goto(base+'/');assert.equal(await page.getByRole('button',{name:/View Lesson Tray/}).count(),0);
 await page.setViewportSize({width:390,height:844});await page.reload();assert.equal(await page.getByRole('button',{name:/View Lesson Tray/}).count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.setViewportSize({width:1440,height:900});await page.goto(base+'/games/image-reveal?topic=animals');const fixtureLabel=page.getByText('LOCAL FIXTURE');if(await fixtureLabel.count())await fixtureLabel.locator('..').evaluate(el=>{el.style.display='none'});await page.getByRole('button',{name:'Settings'}).waitFor({timeout:30000});assert.equal(await page.getByRole('button',{name:/View Lesson Tray/}).count(),0);
 for(const width of [768,1024,1440]){await page.setViewportSize({width,height:900});const title=await page.locator('header[data-game-header] h1').boundingBox();const settings=await page.getByRole('button',{name:'Settings'}).boundingBox();assert.ok(title&&settings&&title.x+title.width<=settings.x,`game title overlaps controls at ${width}px`);}
 console.log('PASS guest shared tray, reorder, edit-return, mobile and active-game visibility');
 await page.goto(base+'/flashcards');await page.evaluate(()=>sessionStorage.removeItem('classendo-guest-lesson-tray'));await Promise.all([page.waitForNavigation(),page.getByLabel('Test as').selectOption('free')]);
 await page.getByText('Free plan',{exact:true}).waitFor();await page.getByRole('textbox',{name:'Search flashcards'}).fill('apple');await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('button',{name:/^apple, image 1/}).click();
 await page.goto(base+'/games');await page.getByRole('button',{name:'View Lesson Tray, 1 card'}).waitFor();await page.getByRole('button',{name:/View Lesson Tray/}).click();dialog=page.getByRole('dialog',{name:/Your lesson tray/});await dialog.getByRole('button',{name:'More lesson tools'}).waitFor();await dialog.getByRole('button',{name:'Save to My Page'}).click();await page.waitForURL('**/flashcards*');await page.getByLabel('Lesson name').waitFor();
 await page.getByRole('button',{name:'Close dialog'}).last().click();await Promise.all([page.waitForNavigation(),page.getByLabel('Test as').selectOption('premium')]);await page.waitForFunction(()=>localStorage.getItem('classendo-account-v2:00000000-0000-4000-8000-000000000222:initialized')==='1');await page.getByRole('button',{name:'View Lesson Tray, 0 cards'}).waitFor();
 await page.getByRole('textbox',{name:'Search flashcards'}).fill('apple');await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('button',{name:/^apple, Premium image/}).click();await page.goto(base+'/printables');await page.getByRole('button',{name:'View Lesson Tray, 1 card'}).waitFor();await page.getByRole('button',{name:/View Lesson Tray/}).click();assert.equal(await page.getByRole('dialog',{name:/Your lesson tray/}).locator('[aria-label^="Tray card"]').count(),1);
 await page.getByRole('dialog',{name:/Your lesson tray/}).getByRole('button',{name:'Close dialog'}).click();await Promise.all([page.waitForNavigation(),page.getByLabel('Test as').selectOption('free')]);await page.getByRole('button',{name:'View Lesson Tray, 1 card'}).waitFor();
 console.log('PASS synthetic Free/Premium account isolation, save handoff and image variant');

 await page.setViewportSize({width:1440,height:900});await page.goto(base+'/worksheets');
 if(await reject.isVisible())await reject.click();
 await page.getByRole('button',{name:'Use Matching'}).click();
 const help=page.getByRole('button',{name:'Close Matching help'});if(await help.isVisible())await help.click();
 await page.getByRole('button',{name:/View Lesson Tray/}).click();
 dialog=page.getByRole('dialog',{name:/Your lesson tray/});await dialog.waitFor();
 page.once('dialog',d=>d.accept());await dialog.getByRole('button',{name:'Edit Lesson'}).click();await page.waitForURL('**/flashcards');
 const savedWorksheet=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('classendo-worksheet-return:00000000-0000-4000-8000-000000000111')||'null'));
 assert.ok(savedWorksheet?.draft);
 await page.getByRole('textbox',{name:'Search flashcards'}).fill('banana');await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('button',{name:'banana',exact:true}).click();
 await page.getByRole('button',{name:'Return to Worksheets'}).click();await page.waitForURL('**/worksheets*');
 await page.waitForFunction(()=>!location.search.includes('resume_tray_edit'));
 await page.getByRole('button',{name:'View Lesson Tray, 2 cards'}).waitFor();
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('classendo-worksheet-return:00000000-0000-4000-8000-000000000111')),null);
 console.log('PASS worksheet draft snapshot and return with updated lesson tray');

} finally { await context.close();await browser.close(); }
