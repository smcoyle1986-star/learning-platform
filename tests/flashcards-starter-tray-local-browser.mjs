// Fresh browser contexts against the isolated loopback vocabulary fixture only.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3200';
const browser=await chromium.launch({headless:true});
async function pageFor(viewport,mode='guest') {
  const context=await browser.newContext({viewport});
  await context.route('**/*',r=>['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname)?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(12000);
  await page.goto(`${base}/flashcards`,{waitUntil:'networkidle'});
  const reject=page.getByRole('button',{name:'Reject non-essential'});if(await reject.isVisible())await reject.click();
  if(mode!=='guest') { await Promise.all([page.waitForEvent('load'),page.getByLabel('Test as').selectOption(mode)]);await page.waitForLoadState('networkidle'); }
  return {context,page};
}
try {
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]) {
    const {context,page}=await pageFor(viewport);
    if (viewport.width < 1024) await page.getByRole('button',{name:'Browse topics'}).click();
    const nav=page.getByRole('navigation',{name:'Vocabulary topics'}).filter({visible:true});
    await nav.getByRole('button',{name:'People & Places',exact:true}).click();
    await nav.getByRole('button',{name:'Body',exact:true}).waitFor();
    await nav.getByRole('button',{name:'Everyday Life',exact:true}).click();
    await nav.getByRole('button',{name:'Health',exact:true}).waitFor();
    assert.equal(await nav.getByRole('button',{name:'Body & Health',exact:true}).count(),0);
    if (viewport.width < 1024) await page.getByRole('dialog',{name:'Browse topics'}).getByRole('button',{name:'Close topics'}).click();
    const food=page.getByRole('button',{name:'Use Food lesson'});
    await food.waitFor(); await food.getByRole('heading',{name:'Food',exact:true}).click();
    let tray=page.getByRole('dialog',{name:'Your lesson tray · 6 cards'});await tray.waitFor();
    assert.equal(await tray.getByRole('button',{name:/^Tray card /}).count(),6);
    await tray.getByRole('button',{name:/Tray card apple/}).waitFor();
    assert.ok(await tray.getByRole('button',{name:/Present 6 cards in Classroom/}).isVisible());
    assert.ok(await tray.getByRole('button',{name:'Lesson Plan'}).isVisible());
    const header=tray.locator('h2').locator('..');
    assert.equal(await header.getByRole('button',{name:'Remove all',exact:true}).count(),1);
    assert.equal(await header.getByRole('button',{name:'Close dialog'}).count(),1);
    await header.getByRole('button',{name:'Remove all',exact:true}).click();
    let confirm=page.getByRole('dialog',{name:'Remove all cards?'});await confirm.waitFor();
    await confirm.getByRole('button',{name:'Keep cards'}).click();
    await page.getByRole('dialog',{name:'Your lesson tray · 6 cards'}).waitFor();
    await tray.getByRole('button',{name:'Close dialog'}).click();
    const stored=await page.evaluate(()=>sessionStorage.getItem('classendo-guest-lesson-tray'));
    await page.getByRole('button',{name:'Use Classroom Objects lesson'}).click();
    confirm=page.getByRole('dialog',{name:'Replace the current tray?'});await confirm.waitFor();
    await confirm.getByRole('button',{name:'Keep current tray'}).click();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('classendo-guest-lesson-tray')),stored);
    await page.getByRole('button',{name:'Use Classroom Objects lesson'}).click();
    confirm=page.getByRole('dialog',{name:'Replace the current tray?'});
    await page.evaluate(()=>{ const key='classendo-guest-lesson-tray';const cards=JSON.parse(sessionStorage.getItem(key));cards[0].word='external change';sessionStorage.setItem(key,JSON.stringify(cards)); });
    await confirm.getByRole('button',{name:'Replace tray'}).click(); await confirm.getByRole('alert').waitFor();
    assert.match(await page.evaluate(()=>sessionStorage.getItem('classendo-guest-lesson-tray')),/external change/);
    await page.evaluate(value=>sessionStorage.setItem('classendo-guest-lesson-tray',value),stored);
    await confirm.getByRole('button',{name:'Keep current tray'}).click();
    await page.getByRole('button',{name:'Use Classroom Objects lesson'}).click();
    confirm=page.getByRole('dialog',{name:'Replace the current tray?'});await confirm.getByRole('button',{name:'Replace tray'}).click();
    tray=page.getByRole('dialog',{name:'Your lesson tray · 6 cards'});await tray.waitFor();
    await tray.getByRole('button',{name:/Tray card pen —/}).waitFor();
    assert.equal(await tray.getByRole('button',{name:/Tray card apple/}).count(),0);
    const before=await page.evaluate(()=>sessionStorage.getItem('classendo-guest-lesson-tray'));
    await tray.getByRole('button',{name:'Remove all',exact:true}).click();
    confirm=page.getByRole('dialog',{name:'Remove all cards?'});await confirm.waitFor();
    await page.evaluate(()=>{ const key='classendo-guest-lesson-tray'; const cards=JSON.parse(sessionStorage.getItem(key));cards[0].word='externally changed';sessionStorage.setItem(key,JSON.stringify(cards)); });
    await confirm.getByRole('button',{name:'Remove all cards'}).click();
    await confirm.getByRole('alert').waitFor();
    assert.match(await page.evaluate(()=>sessionStorage.getItem('classendo-guest-lesson-tray')),/externally changed/);
    await page.evaluate(value=>sessionStorage.setItem('classendo-guest-lesson-tray',value),before);
    await confirm.getByRole('button',{name:'Keep cards'}).click();
    await tray.getByRole('button',{name:'Remove all',exact:true}).click();
    await page.getByRole('dialog',{name:'Remove all cards?'}).getByRole('button',{name:'Remove all cards'}).click();
    await page.getByRole('dialog',{name:'Your lesson tray · 0 cards'}).waitFor();
    assert.deepEqual(JSON.parse(await page.evaluate(()=>sessionStorage.getItem('classendo-guest-lesson-tray'))),[]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await context.close();
  }
  for(const mode of ['free','premium']) {
    const {context,page}=await pageFor({width:1440,height:900},mode);
    await page.getByRole('button',{name:'Use Food lesson'}).click();
    const tray=page.getByRole('dialog',{name:'Your lesson tray · 6 cards'});await tray.waitFor();
    await tray.getByRole('button',{name:'More lesson tools'}).click();
    const menu=tray.getByRole('group',{name:'More lesson tools'});
    for(const label of ['Games','Worksheets','Print Cards','Lesson Plans']) assert.ok(await menu.getByRole('button',{name:label,exact:true}).isVisible());
    assert.ok(await tray.getByRole('button',{name:'Save to My Page'}).isVisible());
    await context.close();
  }
  console.log('Starter panels, modal tools, replacement and removal safeguards passed on desktop and mobile.');
} finally {await browser.close();}
