// Uses only a fresh browser context and the loopback synthetic fixture.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:3200';
const browser = await chromium.launch({headless:true});
const targets = [['Games','/games'],['Worksheets','/worksheets'],['Print Cards','/printables'],['Lesson Plans','/lessons']];
try {
  for (const mode of ['free','premium']) {
    const context = await browser.newContext({viewport:{width:1440,height:900}});
    await context.route('**/*', r => ['127.0.0.1','localhost'].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort());
    const page=await context.newPage(); page.setDefaultTimeout(10000); console.log('Checking', mode);
    await page.goto(`${base}/flashcards`,{waitUntil:'networkidle'});
    const reject=page.getByRole('button',{name:'Reject non-essential'}); if(await reject.isVisible()) await reject.click();
    await Promise.all([page.waitForEvent('load'), page.getByLabel('Test as').selectOption(mode)]);
    await page.waitForLoadState('networkidle');
    console.log('Signed in as', mode);
    const uploads=page.getByRole('navigation',{name:'Vocabulary topics'}).getByRole('button',{name:'My Uploads'});
    if (mode==='free') assert.equal(await uploads.isDisabled(),true);
    else {
      await page.waitForFunction(() => [...document.querySelectorAll('nav[aria-label="Vocabulary topics"] button')].some(button => button.textContent?.includes('My Uploads') && !button.disabled));
      await uploads.click();
      await page.waitForFunction(() => document.querySelector('[aria-label="Search flashcards"]')?.getAttribute('placeholder')==='Search My Uploads');
      const nav=page.getByRole('navigation',{name:'Vocabulary topics'});
      await nav.getByRole('button',{name:'Animals',exact:true}).click(); await nav.getByRole('button',{name:'All Animals',exact:true}).click();
      await page.getByTestId('flashcard-results-grid').getByRole('heading',{name:'cat',exact:true}).waitFor();
    }
    const input=page.getByRole('textbox',{name:'Search flashcards'});
    await input.fill('cat, apple'); await page.getByRole('button',{name:'Search',exact:true}).click();
    const results=page.getByTestId('flashcard-search-groups');
    console.log('Search submitted');
    await results.getByRole('heading',{name:'2. apple',exact:true}).waitFor();
    await results.getByRole('button',{name:/^cat(?:, image .*|$)/}).first().click();
    const premium=results.getByRole('button',{name:/^apple, Premium image/}).first();
    if (mode==='premium') { await premium.waitFor(); await premium.click(); }
    else { assert.equal(await premium.isDisabled(),true); await results.getByRole('button',{name:/^apple, image 1 of/}).first().click(); }
    await page.getByRole('button',{name:/View Lesson Tray, 2 cards/}).click();
    let tray=page.getByRole('dialog',{name:/Your lesson tray/});
    await tray.getByRole('button',{name:/Tray card apple/}).focus(); await page.keyboard.press('ArrowLeft');
    await tray.getByRole('button',{name:/Tray card apple — position 1/}).waitFor();
    assert.ok(await tray.locator('.lesson-tray-scroll').count());
    const id=mode==='free'?'00000000-0000-4000-8000-000000000111':'00000000-0000-4000-8000-000000000222';
    const key=`classendo-account-v2:${id}:classendo-lesson-tray`;
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||'[]')[0]?.word==='apple',key);
    const saved=JSON.parse(await page.evaluate(k=>localStorage.getItem(k),key));
    assert.deepEqual(saved.map(x=>x.word),['apple','cat']);
    if(mode==='premium') assert.match(saved[0].image,/premium/);
    console.log('Tray reordered');
    for (const [label,path] of targets) {
      console.log('Opening', label);
      tray=page.getByRole('dialog',{name:/Your lesson tray/});
      await tray.getByRole('button',{name:'More lesson tools'}).click();
      await tray.getByRole('group',{name:'More lesson tools'}).getByRole('button',{name:label,exact:true}).click();
      await page.waitForURL(url=>url.pathname===path,{timeout:15000});
      assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),key)),saved);
      await page.goto(`${base}/flashcards`,{waitUntil:'networkidle'});
      await page.getByRole('button',{name:/View Lesson Tray, 2 cards/}).click();
    }
    tray=page.getByRole('dialog',{name:/Your lesson tray/});
    await tray.getByRole('button',{name:/Present 2 cards in Classroom/}).click();
    await page.waitForURL(url=>url.pathname==='/flashcards/classroom',{timeout:15000});
    assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),key)),saved);
    await context.close();
  }
  console.log('Free and Premium modal tools preserve reordered cards and image variants.');
} finally { await browser.close(); }
