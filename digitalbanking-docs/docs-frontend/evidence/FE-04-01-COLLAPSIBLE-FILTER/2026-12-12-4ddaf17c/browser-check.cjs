const {chromium}=require('./ai-v4-tools/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const out='digitalbanking-docs/docs-frontend/evidence/FE-04-01-COLLAPSIBLE-FILTER/2026-12-12-4ddaf17c';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true}),results=[];
 try{
  for(const width of [1440,768,360]){
   const page=await browser.newPage({viewport:{width,height:1000}}),requests=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(new URL(r.url()).pathname==='/api/v1/transactions')requests.push(r.url());});
   await page.goto('http://127.0.0.1:5199/customer/history?uiuxPreview=v1&accountId=1&minAmount=1000.00&status=FAILED');
   await page.getByRole('region',{name:'Danh sách giao dịch',exact:true}).waitFor();
   const min=page.getByLabel('Số tiền tối thiểu',{exact:true});
   assert.equal(await min.inputValue(),'1000');
   await min.fill('2500');
   const initialUrl=page.url(),initialRequests=requests.length;
   const close=page.getByRole('button',{name:'Thu gọn bộ lọc',exact:true});
   assert.equal(await close.getAttribute('aria-expanded'),'true');
   await close.focus();await close.press('Enter');
   const open=page.getByRole('button',{name:'Mở rộng bộ lọc',exact:true});
   assert.equal(await open.getAttribute('aria-expanded'),'false');
   assert(await min.isHidden());
   assert(await page.getByRole('region',{name:'Danh sách giao dịch',exact:true}).isVisible());
   await open.press('Tab');
   assert(await page.evaluate(()=>!document.activeElement.closest('#history-filter-fields')));
   assert.equal(page.url(),initialUrl);assert.equal(requests.length,initialRequests);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:`${out}/collapsed-${width}.png`,fullPage:true});
   await open.focus();await open.press('Space');
   assert.equal(await min.inputValue(),'2500');
   assert.equal(page.url(),initialUrl);assert.equal(requests.length,initialRequests);
   await page.getByRole('button',{name:'Lọc',exact:true}).click();
   await page.waitForFunction(()=>new URL(location.href).searchParams.get('minAmount')==='2500.00');
   await page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/transactions'&&new URL(r.url()).searchParams.get('minAmount')==='2500.00').catch(()=>{});
   assert(requests.some(url=>new URL(url).searchParams.get('minAmount')==='2500.00'));
   assert(requests.every(url=>new URL(url).searchParams.get('status')==='COMPLETED'));
   await page.screenshot({path:`${out}/expanded-${width}.png`,fullPage:true});
   const filteredUrl=page.url(),filteredRequests=requests.length;
   await close.click();
   assert.equal(page.url(),filteredUrl);assert.equal(requests.length,filteredRequests);
   assert.deepEqual(errors,[]);
   results.push({width,keyboardToggle:true,hiddenFieldsSkippedByTab:true,draftPreserved:true,urlAndQueryPreserved:true,completedOnly:true,noOverflow:true,pageErrors:errors});
   await page.close();
  }
  fs.writeFileSync(`${out}/browser-result.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
