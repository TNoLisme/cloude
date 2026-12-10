import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
const [state,output]=process.argv.slice(2);mkdirSync(output);
const runtime=JSON.parse(readFileSync(join(state,'runtime.json')));const {secrets}=JSON.parse(readFileSync(join(state,'config.json')));
assert.match(runtime.project,/^banking-qa-vp03-[a-f0-9]{8}$/);assert(runtime.trustedDevices);
const {chromium}=await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({channel:'chrome',headless:true});
const origin='http://localhost:5189';const report={status:'FAIL',checks:[],network:[],pageErrors:[],browser:browser.version()};
let stage='setup';const check=(name)=>report.checks.push({name,status:'PASS'});
const sql=(input)=>execFileSync('docker',['exec','-i',runtime.project+'-postgres-1','psql','-qAtX','-v','ON_ERROR_STOP=1','-U','postgres','-d','digital_banking'],{input,encoding:'utf8',stdio:['pipe','pipe','pipe'],timeout:10000}).trim();
async function mailbox(trace,phone){for(let i=0;i<40;i++){const response=await fetch('http://127.0.0.1:18191/messages?destination='+phone,{headers:{'X-QA-SMS-Token':secrets.QA_SMS_TOKEN}});const code=(await response.json()).find(r=>r.type==='OTP' && r.correlationId===trace)?.otp;if(code)return code;await delay(150);}throw Error('OTP not delivered');}
async function pageIn(context){const page=await context.newPage();page.on('pageerror',error=>report.pageErrors.push(error.name));page.on('response',response=>{const path=new URL(response.url()).pathname;if(path.startsWith('/api/v1/'))report.network.push({path,status:response.status(),fromServiceWorker:response.fromServiceWorker()});});return page;}
async function login(page,username,phone,home){await page.goto(origin+'/login');await page.getByLabel('Tên đăng nhập',{exact:true}).fill(username);await page.getByLabel('Mật khẩu',{exact:true}).fill(secrets.APP_QA_PASSWORD);const [response]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/auth/login'),page.getByRole('button',{name:'Đăng nhập',exact:true}).click()]);assert.equal(response.status(),202);const code=await mailbox(response.headers()['x-correlation-id'],phone);await page.getByLabel('Mã OTP',{exact:true}).fill(code);await page.getByRole('button',{name:'Xác minh OTP',exact:true}).click();await page.waitForURL(url=>url.pathname.startsWith('/'+home));}
async function actionOtp(page,phone){
 const dialog=page.getByRole('dialog').last();
 const first=page.waitForResponse(r=>new URL(r.url()).pathname.startsWith('/api/v1/admin/') && r.request().method()==='POST');
 await dialog.getByRole('button',{name:/Gửi|Xác nhận|Xác minh OTP|Tiếp tục/}).last().click();const response=await first;assert.equal(response.status(),428);
 const code=await mailbox(response.headers()['x-correlation-id'],phone);await dialog.getByLabel(/OTP/).fill(code);
 const final=page.waitForResponse(r=>new URL(r.url()).pathname.startsWith('/api/v1/admin/') && [200,201].includes(r.status()) && r.request().method()==='POST').then(async response=>{const body=await response.json();return {status:()=>response.status(),json:async()=>body};});
 await dialog.getByRole('button',{name:/Gửi|Xác nhận|Xác minh OTP|Tiếp tục/}).last().click();return final;
}

const axeScript=process.env.VP29_AXE_SCRIPT;assert(axeScript,'Set VP29_AXE_SCRIPT to the pinned axe-core package axe.min.js');
async function inspect(page,name){
 await page.waitForLoadState('networkidle');
 await page.waitForFunction(()=>!document.querySelector('.ant-spin-spinning'));
 // Check settled visual states, including the transition from disabled back to enabled controls.
 await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(a=>a.playState==='running' && a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished));});
 const beforeVisual=await page.evaluate(()=>[...document.querySelectorAll('.ant-modal')].filter(e=>e.getClientRects().length).map(e=>({className:e.className,opacity:getComputedStyle(e).opacity,animation:getComputedStyle(e).animationName,transform:getComputedStyle(e).transform})));
 // Playwright fast-forwards finite visual transitions, emitting their normal completion events.
 // Assert the final UI state; do not weaken or suppress any axe rule.
 await page.screenshot({path:join(output,name+'.png'),fullPage:true,animations:'disabled'});
 await page.waitForFunction(()=>[...document.querySelectorAll('.ant-modal')].filter(e=>e.getClientRects().length).every(e=>Number(getComputedStyle(e).opacity)===1));
 if(!await page.evaluate(()=>Boolean(window.axe))) await page.addScriptTag({path:axeScript});
 const result=await page.evaluate(async()=>{
  const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
  const safe=r=>({id:r.id,impact:r.impact,tags:r.tags,help:r.help,helpUrl:r.helpUrl,nodes:r.nodes.map(n=>({target:n.target,failureSummary:n.failureSummary}))});
  const visualDiagnostic=[...document.querySelectorAll('.ant-modal,.ant-modal-content,.ant-empty-description,.ant-modal .ant-btn-primary')].map(e=>({className:e.className,style:{color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor,opacity:getComputedStyle(e).opacity,filter:getComputedStyle(e).filter,animation:getComputedStyle(e).animationName,transition:getComputedStyle(e).transition},ancestors:[...function*(e){while(e){yield e;e=e.parentElement}}(e)].map(x=>({className:x.className,opacity:getComputedStyle(x).opacity,filter:getComputedStyle(x).filter,background:getComputedStyle(x).backgroundColor}))}));
  return {engine:result.testEngine,visualDiagnostic,violations:result.violations.map(safe),incomplete:result.incomplete.map(safe),passes:result.passes.map(r=>r.id),layout:{innerWidth,scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,cssZoom:getComputedStyle(document.documentElement).zoom,devicePixelRatio}};
 });
 report.screens??=[];report.screens.push({name,beforeVisual,...result});
}
try{
 stage='customer';const context=await browser.newContext({locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});const page=await pageIn(context);await page.goto(origin+'/login');await page.getByLabel('Tên đăng nhập',{exact:true}).waitFor();await inspect(page,'login-desktop');
 await page.setViewportSize({width:375,height:812});await inspect(page,'login-mobile');await page.setViewportSize({width:1280,height:900});
 await login(page,'qa-sender','0900000011','customer');await page.getByRole('button',{name:'CCCD của tôi',exact:true}).waitFor();await inspect(page,'customer-home');
 await page.getByRole('button',{name:'CCCD của tôi',exact:true}).click();await page.getByText('CCCD đã lưu: Chưa có thông tin',{exact:true}).waitFor();await inspect(page,'national-id-modal');await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Thiết bị tin cậy',exact:true}).click();await page.getByLabel('Tên thiết bị',{exact:true}).waitFor();await inspect(page,'trusted-devices-modal');await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.goto(origin+'/customer/transfers/new');await page.getByLabel('Số tài khoản người nhận',{exact:true}).waitFor();await inspect(page,'transfer-form');
 for(const id of ['transfer-source','transfer-kind']){
  const combo=page.locator('#'+id);await combo.press('ArrowDown');
  await page.waitForFunction(id=>{const combo=document.getElementById(id);return combo?.getAttribute('aria-expanded')==='true' && !!document.getElementById(combo.getAttribute('aria-controls'));},id);
  const aria=await combo.evaluate(e=>({id:e.id,expanded:e.getAttribute('aria-expanded'),controls:e.getAttribute('aria-controls'),controlledRole:document.getElementById(e.getAttribute('aria-controls'))?.getAttribute('role')}));
  report.lazyComboboxes??=[];report.lazyComboboxes.push(aria);assert.equal(aria.controlledRole,'listbox');
  await inspect(page,id+'-expanded');await combo.press('Escape');
 }
 await page.setViewportSize({width:375,height:812});await inspect(page,'transfer-mobile');await context.close();
 stage='staff';const adminContext=await browser.newContext({locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});const admin=await pageIn(adminContext);await login(admin,'qa-admin','0900000022','staff');
 const accountId=sql("SELECT a.account_id FROM banking.account a JOIN banking.customer c USING(customer_id) JOIN banking.app_user u USING(user_id) WHERE username='qa-sender' ORDER BY a.account_id LIMIT 1;");assert.match(accountId,/^[1-9][0-9]*$/);
 await admin.goto(origin+'/staff/accounts/'+accountId);await admin.getByRole('button',{name:'Đề xuất trạng thái',exact:true}).waitFor();await inspect(admin,'staff-account');await admin.setViewportSize({width:375,height:812});await inspect(admin,'staff-account-mobile');await admin.setViewportSize({width:1280,height:900});
 await admin.getByRole('button',{name:'Đề xuất trạng thái',exact:true}).click();await inspect(admin,'account-review-modal');const dialog=admin.getByRole('dialog').last();const first=admin.waitForResponse(r=>new URL(r.url()).pathname===`/api/v1/admin/accounts/${accountId}/status`&&r.request().method()==='POST');await dialog.getByRole('button',{name:'Xác nhận',exact:true}).click();const challenge=await first;assert.equal(challenge.status(),428);await dialog.getByLabel('Mã OTP',{exact:true}).waitFor();await inspect(admin,'account-otp-modal');
 const code=await mailbox(challenge.headers()['x-correlation-id'],'0900000022');await dialog.getByLabel('Mã OTP',{exact:true}).fill(code);const created=admin.waitForResponse(r=>new URL(r.url()).pathname===`/api/v1/admin/accounts/${accountId}/status`&&r.status()===201);await dialog.getByRole('button',{name:'Xác minh OTP',exact:true}).click();const proposal=await(await created).json();await admin.waitForURL('**/staff/approvals/'+proposal.approvalId);await admin.getByText('ACCOUNT_STATUS_CHANGE',{exact:true}).waitFor();await inspect(admin,'maker-approval-detail');
 const checkerContext=await browser.newContext({locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});const checker=await pageIn(checkerContext);await login(checker,'qa-checker','0900000023','staff');await checker.goto(origin+'/staff/approvals/'+proposal.approvalId);await checker.getByRole('button',{name:'Duyệt trạng thái',exact:true}).waitFor();await inspect(checker,'checker-approval-detail');await checkerContext.close();await adminContext.close();
 const failures=report.screens.flatMap(s=>s.violations.map(v=>({screen:s.name,id:v.id,impact:v.impact})));report.violationSummary=failures;
 assert.deepEqual(report.pageErrors,[]);assert(!report.network.some(r=>r.fromServiceWorker));assert.deepEqual(failures,[],'WCAG A/AA violations must be fixed or reviewed before release');report.status='PASS';
}catch(error){report.failure={stage,type:error.name};throw error;}finally{writeFileSync(join(output,'result.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
