const {chromium}=require(require('node:path').resolve('.tmp/ai-v4-tools/node_modules/playwright'));
const fs=require('node:fs');
const out='digitalbanking-docs/docs-frontend/evidence/FE-08-01-ROLE-LAYOUT/2026-12-12-31798035';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1100},serviceWorkers:'block'});
 const calls=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(url=>url.pathname.startsWith('/api/'),async route=>{
  const path=new URL(route.request().url()).pathname; calls.push({path,method:route.request().method()});
  let body,status=200;
  if(path==='/api/v1/auth/session') body={user:{userId:'1002',customerId:null,userType:'STAFF',displayName:'QA Admin — synthetic',roles:['ADMIN'],privileges:[]},session:{idleExpiresAt:new Date(Date.now()+1800000).toISOString(),absoluteExpiresAt:new Date(Date.now()+28800000).toISOString(),csrfToken:'visual-qa-only',deviceTrusted:true},correlationId:'0f8fad5b-d9cb-469f-a165-70867728950e'};
  else if(path==='/api/v1/admin/users') body={items:[{userId:'1003',roleCodes:['OPERATIONS'],privilegeCodes:[],version:0}],hasMore:false,nextAfter:null};
  else {status=503;body={type:'about:blank',title:'QA fixture not provided',status:503,code:'SERVICE_UNAVAILABLE',retryable:false,correlationId:'0f8fad5b-d9cb-469f-a165-70867728950e',timestamp:new Date().toISOString()};}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://127.0.0.1:5192/staff/roles');
 await page.getByLabel('Mã người dùng',{exact:true}).selectOption('1003');
 await page.getByLabel('Lý do',{exact:false}).fill('Điều chỉnh quyền theo phân công công việc.');
 const results=[];
 for(const width of [1440,768,360]){
  await page.setViewportSize({width,height:1100});
  await page.screenshot({path:out+'/roles-'+width+'.png',fullPage:true});
  results.push({width,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),summary:await page.getByRole('complementary',{name:'Tóm tắt đề xuất'}).innerText()});
 }
 await page.getByLabel('Thao tác',{exact:true}).selectOption('GRANT_PRIVILEGE');
 if(await page.getByLabel('Vai trò',{exact:true}).count()) throw Error('Role field remains for privilege');
 await page.getByRole('button',{name:'Xem lại đề xuất'}).click();
 await page.getByRole('dialog').waitFor();
 await page.screenshot({path:out+'/review-360.png',fullPage:true});
 const result={fixture:'Synthetic ADMIN session + directory; every API intercepted; no backend',results,errors,calls,writes:calls.filter(x=>!['GET','HEAD'].includes(x.method)),reviewOpened:true};
 fs.writeFileSync(out+'/browser.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result,null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
