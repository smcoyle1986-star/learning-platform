import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3300';
if(new URL(base).hostname!=='127.0.0.1')throw Error('Loopback fixture only');
const browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:1400,height:900}});const page=await context.newPage();
try{
 await page.goto(base+'/flashcards');await Promise.all([page.waitForNavigation(),page.getByLabel('Test as').selectOption('premium')]);
 await page.goto(base+'/dashboard');await page.getByRole('navigation',{name:'Your teaching dashboard'}).getByRole('link',{name:'My Resources'}).waitFor();await page.getByRole('link',{name:/My Classes/}).waitFor();await page.getByRole('heading',{name:'Saved Lessons'}).waitFor();
 await page.getByText('Could not load your saved lessons.').waitFor({state:'hidden'});await page.getByText('Could not load your saved worksheets.').waitFor({state:'hidden'});
 assert.equal(await page.getByRole('button',{name:/View Lesson Tray/}).count(),1);
 console.log('PASS fixture My Page tabs and saved-content endpoints');
}finally{await context.close();await browser.close()}
