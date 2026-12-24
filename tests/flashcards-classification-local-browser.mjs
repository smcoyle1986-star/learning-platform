import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3200';
if (new URL(base).hostname !== '127.0.0.1' || new URL(base).protocol !== 'http:') throw new Error('Loopback fixture only');
const browser = await chromium.launch({headless:true});
try {
  for (const viewport of [{width:1440,height:900}, {width:768,height:1024}, {width:390,height:844}]) {
    const page = await browser.newPage({viewport});
    await page.route('**/*', (route) => ['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
    const errors=[]; page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${base}/flashcards`, {waitUntil:'networkidle'});
    const reject = page.getByRole('button',{name:'Reject non-essential'}); if(await reject.isVisible()) await reject.click();
    const mobile = viewport.width < 1024;
    assert.equal(await page.getByRole('button',{name:'noun',exact:true}).count(),0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    if (!mobile) { const side=await page.getByRole('navigation',{name:'Vocabulary topics'}).boundingBox(), search=await page.getByRole('textbox',{name:'Search flashcards'}).boundingBox(); assert.ok(side.x < search.x && Math.abs(side.y-search.y)<30); }
    if (mobile) await page.getByRole('button',{name:'Browse topics',exact:true}).click();
    const nav = page.getByRole('navigation',{name:'Vocabulary topics'}).filter({visible:true});
    await nav.getByRole('button',{name:'Animals',exact:true}).click();
    await nav.getByRole('button',{name:'All Animals',exact:true}).click();
    if (mobile) await page.getByRole('dialog',{name:'Browse topics'}).getByRole('button',{name:'Show cards'}).click();
    await page.getByTestId('flashcard-results-grid').getByRole('heading',{name:'cat',exact:true}).waitFor();
    assert.ok((await page.getByTestId('flashcard-results-grid').getByRole('heading',{name:'dog',exact:true}).count()) > 0);
    await page.getByTestId('flashcard-results-grid').getByRole('heading',{name:'cat',exact:true}).click();
    await page.getByRole('button',{name:/View Lesson Tray, 1/}).waitFor();
    if (!mobile) {
      await nav.getByRole('button',{name:'Food & Drink',exact:true}).click();
      await nav.getByRole('button',{name:'All Food & Drink',exact:true}).click();
      const apple = page.getByTestId('flashcard-results-grid').locator('div.group').filter({has:page.getByRole('heading',{name:'apple',exact:true})});
      await apple.getByRole('button',{name:'Next image'}).click();
      await apple.getByText('Premium',{exact:true}).waitFor();
      await apple.getByRole('heading',{name:'apple',exact:true}).click();
      assert.equal(await page.getByRole('button',{name:/View Lesson Tray, 1/}).count(),1);
      await page.screenshot({path:'/tmp/classendo-category-desktop.png'});
    }
    const input=page.getByRole('textbox',{name:'Search flashcards'}); await input.fill('dog'); await page.getByRole('button',{name:'Search',exact:true}).click();
    await page.getByRole('heading',{name:'Search results'}).waitFor();
    assert.equal(await input.inputValue(),'dog');
    await page.getByRole('button',{name:/View Lesson Tray, 1/}).click();
    await page.getByRole('dialog',{name:/lesson tray/i}).waitFor();
    assert.equal(await input.inputValue(),'dog');
    await page.keyboard.press('Escape');
    if (!mobile) {
      await nav.getByRole('button',{name:'Everyday Life',exact:true}).click();
      await nav.getByRole('button',{name:'All Everyday Life',exact:true}).click();
      const grid = page.getByTestId('flashcard-results-grid');
      await grid.getByRole('heading',{name:'chair',exact:true}).waitFor();
      await grid.getByRole('heading',{name:'wake up',exact:true}).waitFor();
      await nav.getByRole('button',{name:'Search by word type'}).click();
      for (const [scope, expected] of [['Nouns','nouns'],['Phonics','phonics']]) {
        await nav.getByRole('button',{name:scope,exact:true}).click();
        await input.fill('cat'); await page.getByRole('button',{name:'Search',exact:true}).click();
        const group=page.getByTestId('flashcard-search-groups');
        await group.getByRole('heading',{name:'1. cat'}).waitFor();
        assert.match(await group.getByRole('button',{name:'cat',exact:true}).locator('img').getAttribute('src'),new RegExp(expected));
      }
    }
    if (mobile) {
      await page.getByRole('button',{name:'Browse topics',exact:true}).click();
      const dialog=page.getByRole('dialog',{name:'Browse topics'}); await dialog.waitFor(); await page.screenshot({path:'/tmp/classendo-category-mobile.png'});
      await page.keyboard.press('Escape'); await dialog.waitFor({state:'hidden'});
      assert.equal(await page.evaluate(() => document.activeElement?.textContent?.includes('Browse topics')),true);
      if (viewport.width === 390) {
        await input.fill('cat, dog, apple, banana, bread, rice'); await page.getByRole('button',{name:'Search',exact:true}).click();
        await page.getByTestId('flashcard-search-groups').getByRole('heading',{name:'6. rice'}).waitFor();
        await page.getByRole('button',{name:'Add matched cards'}).click();
        const limit=page.getByRole('button',{name:'Continue with 6 cards'}); if(await limit.isVisible()) await limit.click();
        await page.getByRole('button',{name:/View Lesson Tray, 6 cards/}).click();
        const tray=page.getByRole('dialog',{name:/Your lesson tray/});
        await tray.getByRole('scrollbar').waitFor();
        await tray.getByRole('button',{name:'Remove cat from tray'}).first().click();
        await page.getByRole('dialog',{name:/Your lesson tray · 5 cards/}).waitFor();
        await page.keyboard.press('Escape');
      }
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('Desktop and mobile classification, search, tray and drawer checks passed.');
} finally { await browser.close(); }
