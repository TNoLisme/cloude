const {chromium}=require('./ai-v4-tools/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const out='digitalbanking-docs/docs-frontend/evidence/FE-02-01-HEADER-SECURITY/2026-12-12-4ddaf17c';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true}),results=[];
 try{
  for(const width of [1440,768,360]){
   const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:5199/customer?uiuxPreview=v1');
   await page.getByText('Chào mừng trở lại',{exact:true}).waitFor();
   const header=page.locator('header').filter({hasText:'Chào mừng trở lại'});
   assert.equal(await header.getByRole('button',{name:'Bảo mật',exact:true}).count(),0);
   assert(await header.getByRole('button',{name:'Đăng xuất',exact:true}).isVisible());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:`${out}/header-${width}.png`,fullPage:true});
   if(width===1440)await header.screenshot({path:`${out}/header.png`});
   const menu=page.getByRole('button',{name:'Menu',exact:true});
   if(await menu.isVisible())await menu.click();
   await page.getByRole('link',{name:'Bảo mật',exact:true}).click();
   await page.waitForURL('**/security/devices');
   await page.getByRole('heading',{name:'Bảo mật',exact:true}).waitFor();
   assert.deepEqual(errors,[]);
   results.push({width,noHeaderSecurity:true,logoutVisible:true,menuSecurityOpens:true,noOverflow:true,pageErrors:errors});
   await page.close();
  }
  fs.writeFileSync(`${out}/browser-result.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
