const { chromium } = require(process.cwd() + '/.tmp/ai-v4-tools/node_modules/playwright');
const fs = require('node:fs');
const out='digitalbanking-docs/docs-frontend/evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const cases=[['customers','/staff/customers/2001?staffPreview=v2'],['transactions','/staff/transactions?uiuxPreview=v1&uiuxRole=staff'],['accounts','/staff/accounts?uiuxPreview=v1&uiuxRole=staff'],['approvals','/staff/approvals?approvalPreview=v2'],['maker-checker','/staff/maker-checker?makerCheckerPreview=v1'],['roles','/staff/roles?rolePreview=v2'],['risk','/staff/risk?fraudPreview=v2'],['audit','/staff/audit?auditPreview=v2']];
 const results=[];
 for(const [name,url] of cases.filter(([name])=>!process.argv[2] || name===process.argv[2])){
   const page=await context.newPage(); const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:5191'+url);
   await page.locator('h1').first().waitFor();
   await page.waitForTimeout(1800);
   for(const width of [1440,768,360]){
     await page.setViewportSize({width,height:1000});
     await page.screenshot({path:`${out}/${name}-${width}.png`,fullPage:true});
     results.push({name,width,heading:await page.locator('h1').first().innerText(),pageOverflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),errors:[...errors]});
   }
   await page.close();
 }
 fs.writeFileSync(out+(process.argv[2]?'/browser-'+process.argv[2]+'-final.json':'/browser-results.json'),JSON.stringify(results,null,2));
 console.log(JSON.stringify(results,null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

