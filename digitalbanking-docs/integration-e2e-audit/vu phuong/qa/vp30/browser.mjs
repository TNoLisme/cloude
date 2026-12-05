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
assert(process.env.VP30_CHROMIUM_EXECUTABLE,'Set a full Chrome for Testing executable with extension support');
const extension=join(state,'native-zoom-extension');mkdirSync(extension,{mode:0o700});
writeFileSync(join(extension,'manifest.json'),JSON.stringify({manifest_version:3,name:'Owned QA native tab zoom',version:'1.0',permissions:['tabs'],host_permissions:['http://localhost/*'],background:{service_worker:'background.js'}}),{mode:0o600});
writeFileSync(join(extension,'background.js'),'chrome.runtime.onInstalled.addListener(()=>{});',{mode:0o600});
const context=await chromium.launchPersistentContext(join(state,'native-chrome-profile'),{executablePath:process.env.VP30_CHROMIUM_EXECUTABLE,headless:true,viewport:null,args:['--disable-extensions-except='+extension,'--load-extension='+extension,'--window-size=1440,1000']});
const background=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker');
const browser=context.browser();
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

async function zoom(factor){return background.evaluate(async({origin,factor})=>{const tabs=(await chrome.tabs.query({})).filter(t=>t.url?.startsWith(origin+'/'));if(tabs.length!==1)throw Error('Only one owned application tab is permitted');await chrome.tabs.setZoom(tabs[0].id,factor);return chrome.tabs.getZoom(tabs[0].id);},{origin,factor});}
async function zoomValue(){return background.evaluate(async origin=>{const tabs=(await chrome.tabs.query({})).filter(t=>t.url?.startsWith(origin+'/'));if(tabs.length!==1)throw Error('Ambiguous owned QA tab');return chrome.tabs.getZoom(tabs[0].id);},origin);}
async function layout(page,name){
 await page.waitForLoadState('networkidle');
 const geometry=await page.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,left:r.left,right:r.right,width:r.width,display:getComputedStyle(e).display};};
  return {innerWidth,media767:matchMedia('(max-width:767px)').matches,mains:[...document.querySelectorAll('main')].map(rect),asides:[...document.querySelectorAll('aside')].map(rect),controls:[...document.querySelectorAll('button,input')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.disabled;}).map(e=>({...rect(e),role:e.getAttribute('role'),label:e.getAttribute('aria-label')??(e.tagName==='BUTTON'?e.textContent?.trim():e.id)}))};
 });
 report.renderDiagnostics??=[];report.renderDiagnostics.push({name,...geometry});
 assert.equal(geometry.media767,true,'Native zoom must change responsive media queries');
 assert(geometry.controls.every(r=>r.left>=-1&&r.right<=geometry.innerWidth+1),'Critical enabled controls must fit horizontally at native200%');
 await page.screenshot({path:join(output,name+'-viewport.png'),fullPage:false,animations:'disabled'});
 await page.screenshot({path:join(output,name+'.png'),fullPage:true,animations:'disabled'});
 await delay(300);await page.waitForFunction(()=>[...document.querySelectorAll('.ant-modal,.ant-modal-mask')].filter(e=>e.getBoundingClientRect().width>0).every(e=>getComputedStyle(e).opacity==='1'));
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const cdp=await context.newCDPSession(page);
 const surface=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
 writeFileSync(join(output,name+'-surface.png'),Buffer.from(surface.data,'base64'));await cdp.detach();

 const value=await page.evaluate(()=>({innerWidth,outerWidth,innerHeight,devicePixelRatio,visualScale:visualViewport.scale,cssZoom:getComputedStyle(document.documentElement).zoom,bodyZoom:getComputedStyle(document.body).zoom,scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth}));
 value.nativeZoom=await zoomValue();assert.equal(value.cssZoom,'1');assert.equal(value.bodyZoom,'1');assert.equal(value.visualScale,1);assert.equal(value.nativeZoom,2);assert(value.scrollWidth<=value.clientWidth+1,'Horizontal page overflow at native200%');
 report.layouts??=[];report.layouts.push({name,...value});return value;
}
async function tabTo(page,locator){
 for(let i=0;i<80;i++){
  if(await locator.evaluate(e=>e===document.activeElement))return;
  await page.keyboard.press('Tab');
 }
 throw Error('Keyboard could not reach the intended control');
}
async function focus(locator,name){
 // Finish the native CSS focus transition before comparing its final color.
 await locator.screenshot({path:join(output,'focus-'+name+'.png'),animations:'disabled'});
 const value=await locator.evaluate(e=>{const s=getComputedStyle(e);return {tag:e.tagName,id:e.id,outlineStyle:s.outlineStyle,outlineWidth:s.outlineWidth,outlineColor:s.outlineColor,focusVisible:e.matches(':focus-visible')};});
 assert.equal(value.focusVisible,true);assert.equal(value.outlineStyle,'solid');assert.equal(value.outlineWidth,'3px');assert.equal(value.outlineColor,'rgb(40, 104, 178)');report.focus??=[];report.focus.push({name,...value});
}
async function boundary(locator,name){
 await locator.screenshot({path:join(output,'boundary-'+name+'.png'),animations:'disabled'});
 const value=await locator.evaluate(e=>{
  const element=e.closest('.ant-input-affix-wrapper')??e;const s=getComputedStyle(element);
  const rgb=text=>text.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number);
  const luminance=rgb=>rgb.map(x=>x/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[0.2126,0.7152,0.0722][i],0);
  let parent=element.parentElement,bg='rgb(255, 255, 255)';while(parent){const color=getComputedStyle(parent).backgroundColor;if(!color.startsWith('rgba')||!color.endsWith(', 0)')){bg=color;break;}parent=parent.parentElement;}
  const border=luminance(rgb(s.borderColor)),background=luminance(rgb(bg));return {border:s.borderColor,background:bg,ratio:(Math.max(border,background)+0.05)/(Math.min(border,background)+0.05),focused:e===document.activeElement};
 });
 assert.equal(value.focused,false,'Measure the unfocused control boundary');assert(value.ratio>=3,'Control boundary contrast below3:1');report.boundaries??=[];report.boundaries.push({name,...value});
}
async function keyboardLogin(page,username,phone,home){
 await page.goto(origin+'/login');const usernameInput=page.getByLabel('Tên đăng nhập',{exact:true});await usernameInput.waitFor();await tabTo(page,usernameInput);await page.keyboard.type(username);
 await tabTo(page,page.getByLabel('Mật khẩu',{exact:true}));await page.keyboard.type(secrets.APP_QA_PASSWORD);await tabTo(page,page.getByRole('button',{name:'Đăng nhập',exact:true}));
 const first=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/auth/login');await page.keyboard.press('Enter');const challenge=await first;assert.equal(challenge.status(),202);
 const code=await mailbox(challenge.headers()['x-correlation-id'],phone);const otpInput=page.getByLabel('Mã OTP',{exact:true});await otpInput.waitFor();await tabTo(page,otpInput);await page.keyboard.type(code);await tabTo(page,page.getByRole('button',{name:'Xác minh OTP',exact:true}));await page.keyboard.press('Enter');await page.waitForURL(url=>url.pathname.startsWith('/'+home));check('Password and OTP login through Tab/type/Enter for '+home);
}
try{
 stage='native-zoom';const page=context.pages()[0]??await pageIn(context);page.on('pageerror',e=>report.pageErrors.push(e.name));await page.goto(origin+'/login');await page.getByLabel('Tên đăng nhập',{exact:true}).waitFor();await zoom(1);
 const before=await page.evaluate(()=>({innerWidth,outerWidth,devicePixelRatio,visualScale:visualViewport.scale,cssZoom:getComputedStyle(document.documentElement).zoom}));assert.equal(await zoom(2),2);await page.waitForFunction(width=>innerWidth<width/1.9,before.innerWidth);const after=await layout(page,'login-native200');assert.equal(after.devicePixelRatio,before.devicePixelRatio*2);assert.equal(after.outerWidth,before.outerWidth);report.nativeZoomProof={method:'chrome.tabs.setZoom/getZoom in owned temporary MV3 extension, viewport:null; no CSS/pinch/device-metrics zoom',before,after};check('Actual browser200%: unchanged physical window and CSS zoom1; layout width halves and DPR doubles');
 await tabTo(page,page.getByLabel('Tên đăng nhập',{exact:true}));await focus(page.getByLabel('Tên đăng nhập',{exact:true}),'login-username');
 await keyboardLogin(page,'qa-sender','0900000011','customer');await layout(page,'customer-native200');
 const trigger=page.getByRole('button',{name:'CCCD của tôi',exact:true});await tabTo(page,trigger);await focus(trigger,'customer-national-id-trigger');await page.keyboard.press('Enter');await page.getByText('CCCD đã lưu: Chưa có thông tin',{exact:true}).waitFor();await page.waitForLoadState('networkidle');
 const input=page.getByLabel('CCCD mới (12 chữ số)',{exact:true});await tabTo(page,input);await focus(input,'national-id-input');await page.keyboard.press('Tab');await boundary(input,'unfocused-national-id');
 const dialog=page.getByRole('dialog');for(let i=0;i<8;i++){await page.keyboard.press('Tab');assert(await dialog.evaluate(e=>e.contains(document.activeElement)),'Focus escaped modal');}check('Keyboard Enter opens optional ID; native focus ring and Tab trap work at200%');await layout(page,'national-id-native200');
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});await page.waitForFunction(()=>document.activeElement?.textContent?.trim()==='CCCD của tôi');check('Escape closes modal and restores trigger focus');
 await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();await page.waitForURL('**/login');
 stage='staff-keyboard';await keyboardLogin(page,'qa-admin','0900000022','staff');const accountId=sql("SELECT a.account_id FROM banking.account a JOIN banking.customer c USING(customer_id) JOIN banking.app_user u USING(user_id) WHERE username='qa-sender' ORDER BY a.account_id LIMIT 1;");assert.match(accountId,/^[1-9][0-9]*$/);
 await page.goto(origin+'/staff/accounts/'+accountId);const propose=page.getByRole('button',{name:'Đề xuất trạng thái',exact:true});await propose.waitFor();await layout(page,'staff-account-native200');await tabTo(page,propose);await focus(propose,'account-proposal-trigger');await page.keyboard.press('Enter');await page.getByText('Xác nhận đề xuất trạng thái',{exact:true}).waitFor();await layout(page,'account-review-native200');
 stage='account-focus-return';const review=page.getByRole('dialog');for(let i=0;i<6;i++){await page.keyboard.press('Tab');assert(await review.evaluate(e=>e.contains(document.activeElement)),'Focus escaped account review');}await page.keyboard.press('Escape');await review.waitFor({state:'hidden'});await page.waitForFunction(()=>document.activeElement?.textContent?.trim()==='Đề xuất trạng thái');check('Account review title, Tab trap, Escape and focus return work at native200%');
 assert.deepEqual(report.pageErrors,[]);await zoom(1);report.status='PASS';
}catch(error){report.failure={stage,type:error.name};throw error;}finally{writeFileSync(join(output,'result.json'),JSON.stringify(report,null,2)+'\n');await context.close();}
