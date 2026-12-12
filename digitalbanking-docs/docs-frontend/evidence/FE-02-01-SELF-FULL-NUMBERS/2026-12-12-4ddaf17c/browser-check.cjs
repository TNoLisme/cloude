const {chromium}=require('./ai-v4-tools/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const out='digitalbanking-docs/docs-frontend/evidence/FE-02-01-SELF-FULL-NUMBERS/2026-12-12-4ddaf17c';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true}),results=[];
 try{
  for(const width of [1440,768,360]){
   const page=await browser.newPage({viewport:{width,height:1000}}),errors=[],urls=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))urls.push(r.url());});
   const goto=path=>page.goto('http://127.0.0.1:5199'+path+(path.includes('?')?'&':'?')+'uiuxPreview=v1');
   await goto('/customer');
   await page.getByText('000000003001',{exact:true}).first().waitFor();
   await goto('/customer/profile');
   await page.getByText('0901234123',{exact:true}).waitFor();
   await page.getByText('000000003001',{exact:true}).waitFor();
   assert(await page.getByText('n***@example.test',{exact:true}).isVisible());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:`${out}/profile-${width}.png`,fullPage:true});
   await goto('/customer/profile?uiuxState=profile-no-phone');
   await page.getByText('Chưa cập nhật',{exact:true}).waitFor();
   assert.equal(await page.getByText('0901234123',{exact:true}).count(),0);
   await goto('/customer/accounts/3001');
   await page.getByText('000000003001',{exact:true}).first().waitFor();
   await goto('/customer/transfers/new');
   await page.getByLabel('Số tiền (VND)',{exact:true}).waitFor();
   await page.locator('#transfer-source').focus();await page.locator('#transfer-source').press('ArrowDown');
   await page.getByText('000000003001 · 25.000.000 ₫',{exact:true}).last().waitFor();
   await page.keyboard.press('Escape');
   await goto('/customer/history');
   await page.getByLabel('Tài khoản',{exact:true}).waitFor();
   assert((await page.locator('#history-account').textContent()).includes('000000003001'));
   await page.getByRole('region',{name:'Danh sách giao dịch',exact:true}).waitFor();
   await page.getByText('**** **** 4821',{exact:true}).waitFor();
   assert(!urls.some(url=>url.includes('000000003001')||url.includes('0901234123')));
   assert(await page.evaluate(()=>![...Object.values(localStorage),...Object.values(sessionStorage)].some(v=>v.includes('000000003001')||v.includes('0901234123'))));
   assert.deepEqual(errors,[]);
   results.push({width,homeAndAccountFull:true,selfPhone:true,nullPhonePlaceholder:true,sourceAndFilterFull:true,counterpartyMasked:true,emailMasked:true,noPersistentNumbers:true,noSensitiveUrl:true,noOverflow:true,pageErrors:errors});
   await page.close();
  }
  fs.writeFileSync(`${out}/browser-result.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
