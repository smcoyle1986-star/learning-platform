// Run against an isolated local/staging server. All account and download writes are intercepted.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const origin = process.env.TEST_BASE_URL || 'http://localhost:3100';
const browser = await chromium.launch({headless:true});
const userId = '00000000-0000-4000-8000-000000000123';
const resourcePath = '/free-resources/spelling/level-1/week-01';
const promptKey = 'classendo-download-membership-prompt';
const base = {userId:null,isAuthenticated:false,isPremium:false,accountPlan:'guest',premiumAccessSource:null,administratorRole:null,isAdministrator:false,complimentaryPremiumAccess:null,featuredGameId:'image-reveal',featuredWorksheetType:'matching',dashboardSaveLimit:6,subscription:null,welcomeTrial:{active:false,startedAt:null,endsAt:null,used:false,daysRemaining:0,expiredNoticeRequired:false}};
const item = {id:'test-class',name:'Class A',archived:false,revision:1,levels:{spelling:1},progress:{}};
async function fixture(plan='guest', opts={}) {
  const ctx=await browser.newContext({acceptDownloads:true});
  const access={...base,...(plan==='guest'?{}:{userId,isAuthenticated:true,accountPlan:plan==='premium'?'premium':'basic',isPremium:plan==='premium',premiumAccessSource:plan==='premium'?'stripe':null})};
  if (opts.completion) await ctx.addInitScript(({key,value})=>localStorage.setItem(key,value),{key:`classendo-class-completion:${userId}`,value:opts.completion});
  if (opts.preference) await ctx.addInitScript(({k,v})=>localStorage.setItem(k,v),{k:promptKey,v:opts.preference});
  if(plan!=='guest') {
    const user={id:userId,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
    const payload=Buffer.from(JSON.stringify({sub:userId,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');
    const session={access_token:`eyJhbGciOiJIUzI1NiJ9.${payload}.test`,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user};
    await ctx.addInitScript(({session})=>localStorage.setItem('sb-abtlfkrxdxbhgkjgqxiu-auth-token',JSON.stringify(session)),{session});
    await ctx.route('**/auth/v1/**',r=>r.fulfill({json:user}));
    await ctx.route('**/rest/v1/**',r=>r.fulfill({json:{id:userId,username:'Test'}}));
  }
  await ctx.route('**/mock.pdf', r=>r.fulfill({status:200,headers:{'content-type':'application/pdf','content-disposition':'attachment; filename=mock.pdf'},body:'%PDF-1.4 test'}));
  const posts=[];
  await ctx.route('**/api/**',async r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/api/billing/access') return r.fulfill({json:access});
    if(path==='/api/resource-classes') {
      if(r.request().method()==='POST') posts.push(r.request().postDataJSON());
      return r.fulfill({json:{classes:opts.classes || []}});
    }
    if(path.startsWith('/api/resource-downloads/')) {
      if(opts.delay) await new Promise(resolve=>setTimeout(resolve,opts.delay));
      if(opts.denied) return r.fulfill({status:429,json:{code:'guest_limit',allowance:{allowed:false,limit:3,remaining:0,resetsAt:null}}});
      return r.fulfill({json:{url:origin+'/mock.pdf',allowance:{allowed:true,limit:3,remaining:opts.remaining ?? 2,resetsAt:null}}});
    }
    if(path==='/api/games/popularity')return r.fulfill({json:{weekly:[],allTime:[]}});
    return r.fulfill({json:{ok:true}});
  });
  const page=await ctx.newPage();
  await page.goto(origin+resourcePath);
  const cookie=page.getByRole('button',{name:'Reject non-essential'}); if(await cookie.isVisible()) await cookie.click();
  await page.getByRole('heading',{name:'Download options'}).waitFor();
  return {ctx,page,posts};
}
async function download(page) { await page.getByRole('button',{name:'PDF Free',exact:true}).click(); }
try {
  {const {ctx,page}=await fixture('guest',{delay:600}); const click=download(page); const dialog=page.getByRole('dialog',{name:'Getting your download ready'}); await dialog.waitFor(); assert.equal(await dialog.locator('svg').count(),1); await click; await page.getByRole('dialog',{name:'Keep your resources together'}).waitFor(); await ctx.close();}
  {const {ctx,page}=await fixture('guest',{remaining:1}); await download(page); await page.getByRole('dialog',{name:'Keep your resources together'}).waitFor(); assert.match(await page.getByRole('dialog',{name:'Keep your resources together'}).innerText(),/one guest resource left/i); await page.getByRole('button',{name:'Maybe later'}).click(); await download(page); await page.waitForTimeout(200); assert.equal(await page.getByRole('dialog',{name:'Keep your resources together'}).count(),0); await ctx.close();}
  {const {ctx,page}=await fixture('guest',{preference:'never',denied:true}); await download(page); await page.getByRole('dialog',{name:'Guest download limit reached'}).waitFor(); assert.equal(await page.getByRole('dialog',{name:'Keep your resources together'}).count(),0); await ctx.close();}
  {const {ctx,page}=await fixture('guest',{preference:String(Date.now()-86400001)}); await download(page); await page.getByRole('dialog',{name:'Keep your resources together'}).waitFor(); await page.getByRole('button',{name:'Don’t show again'}).click(); assert.equal(await page.evaluate(k=>localStorage.getItem(k),promptKey),'never'); await ctx.close();}
  {const {ctx,page}=await fixture('free'); await download(page); await page.getByRole('dialog',{name:'Track progress for every class'}).waitFor(); assert.equal(await page.getByRole('link',{name:'Explore Premium'}).count(),1); await ctx.close();}
  {const {ctx,page,posts}=await fixture('premium',{classes:[item]}); await download(page); await page.getByRole('dialog',{name:'Choose a class'}).waitFor(); await page.getByRole('dialog',{name:'Choose a class'}).getByLabel('Class').selectOption('test-class'); await page.getByRole('button',{name:'Continue',exact:true}).click(); await page.getByRole('dialog',{name:'Mark this week as complete?'}).waitFor(); await page.getByRole('button',{name:'Mark week as complete'}).click(); await page.getByText('Class A · Week marked complete.').waitFor(); assert.equal(posts[0].id,'test-class'); assert.equal(posts[0].week,1); assert.equal(posts[0].completed,true); await ctx.close();}
  {const {ctx,page,posts}=await fixture('premium',{classes:[item],completion:'automatic'}); await page.getByLabel('Download for class').selectOption('test-class'); await download(page); await page.getByText('Class A · Week marked complete.').waitFor(); assert.equal(posts[0].completed,true); assert.equal(await page.getByRole('dialog',{name:'Mark this week as complete?'}).count(),0); await ctx.close();}
  {const {ctx,page,posts}=await fixture('premium',{classes:[item],completion:'manual'}); await page.getByLabel('Download for class').selectOption('test-class'); await download(page); await page.waitForTimeout(300); assert.equal(posts.length,0); assert.equal(await page.getByRole('dialog',{name:'Mark this week as complete?'}).count(),0); await ctx.close();}
  {const {ctx,page}=await fixture('premium'); await download(page); await page.getByRole('dialog',{name:'Track progress with My Classes'}).waitFor(); await ctx.close();}
  {const {ctx,page}=await fixture(); await page.goto(origin+'/'); await page.getByRole('heading',{name:'Free English teaching resources'}).waitFor(); await page.goto(origin+'/games'); await page.getByRole('button',{name:'Choose topic'}).first().click(); await page.getByRole('heading',{name:'Choose a topic for Image Reveal'}).waitFor(); await page.getByRole('button',{name:'Preview Animals'}).click(); await page.getByRole('dialog').waitFor(); await ctx.close();}
  console.log('PASS resource prompts, preferences, allowance, class tracking, homepage and game modal');
} finally {await browser.close();}
