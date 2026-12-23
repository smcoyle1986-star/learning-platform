// Run only against the isolated synthetic fixture.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3200'; const browser=await chromium.launch({headless:true});
const ctx=await browser.newContext();
try {
 const page=await ctx.newPage(); await page.goto(base+'/flashcards');
 const prompt=page.getByRole('complementary',{name:'Cookie preferences'});await prompt.waitFor();
 await prompt.getByRole('button',{name:'Reject non-essential'}).click(); assert.equal(await prompt.count(),0);
 await page.reload();assert.equal(await prompt.count(),0);
 for(const path of ['/login','/signup','/flashcards']){await page.goto(base+path);await page.waitForTimeout(200);assert.equal(await prompt.count(),0,path)}
 await page.goto(base+'/signup');await page.getByRole('combobox',{name:'Test as'}).selectOption('premium');await page.waitForURL('**/flashcards');await page.waitForTimeout(300);assert.equal(await prompt.count(),0);
 await page.getByRole('combobox',{name:'Test as'}).selectOption('free');await page.waitForURL('**/flashcards');await page.waitForTimeout(300);assert.equal(await prompt.count(),0);
 const second=await ctx.newPage();await second.goto(base+'/flashcards');await second.waitForTimeout(300);assert.equal(await second.getByRole('complementary',{name:'Cookie preferences'}).count(),0);
 // Simulate a new browser session while retaining persistent local storage.
 await ctx.clearCookies({name:'classendo-analytics-declined'}); await page.reload();await prompt.waitFor();
 await prompt.getByRole('button',{name:'Accept analytics'}).click();await ctx.clearCookies({name:'classendo-analytics-declined'});await page.reload();await page.waitForTimeout(300);assert.equal(await prompt.count(),0);
 const third=await ctx.newPage();await third.goto(base+'/signup');await third.waitForTimeout(300);assert.equal(await third.getByRole('complementary',{name:'Cookie preferences'}).count(),0);
 console.log('PASS site-wide analytics consent across refresh, navigation, account switch, tabs and subsequent session');
} finally {await ctx.close();await browser.close()}
