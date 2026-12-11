const {chromium}=require(process.cwd() + '/.tmp/ai-v4-tools/node_modules/playwright');
const fs=require('node:fs');
const out='digitalbanking-docs/docs-frontend/evidence/FE-STAFF-UI-REFINE/2026-12-10-8e7429e';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 const calls=[];
 await page.route(url=>url.pathname.startsWith('/api/'),async route=>{
  const path=new URL(route.request().url()).pathname; calls.push({path,method:route.request().method()});
  let body,status=200;
  if(path==='/api/v1/auth/session') body={user:{userId:'1002',customerId:null,userType:'STAFF',displayName:'QA Admin — synthetic',roles:['ADMIN'],privileges:[]},session:{idleExpiresAt:new Date(Date.now()+1800000).toISOString(),absoluteExpiresAt:new Date(Date.now()+28800000).toISOString(),csrfToken:'visual-qa-only',deviceTrusted:true},correlationId:'0f8fad5b-d9cb-469f-a165-70867728950e'};
  else if(path==='/api/v1/admin/retention/holds') body=[];
  else {status=503;body={type:'about:blank',title:'QA fixture not provided',status:503,code:'SERVICE_UNAVAILABLE',retryable:false,correlationId:'0f8fad5b-d9cb-469f-a165-70867728950e',timestamp:new Date().toISOString()};}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://127.0.0.1:5192/staff/approvals');
 await page.getByRole('button',{name:'Vận hành dữ liệu'}).click().catch(async e=>{console.log('CALLS',calls,'BODY',await page.locator('body').innerText());throw e});
 await page.getByRole('dialog').waitFor();
 await page.waitForTimeout(400);
 await page.screenshot({path:out+'/maintenance-limits-1440.png',fullPage:true});
 await page.getByRole('tab',{name:'Legal hold / archive'}).click();
 await page.waitForTimeout(400);
 await page.screenshot({path:out+'/maintenance-holds-1440.png',fullPage:true});
 await page.setViewportSize({width:360,height:1000});
 await page.screenshot({path:out+'/maintenance-holds-360.png',fullPage:true});
 const result={fixture:'AuthResponse ADMIN synthetic; GET holds empty; all other API intercepted as 503; no backend',calls,pageOverflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),writes:calls.filter(x=>!['GET','HEAD'].includes(x.method))};
 fs.writeFileSync(out+'/maintenance-browser.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
