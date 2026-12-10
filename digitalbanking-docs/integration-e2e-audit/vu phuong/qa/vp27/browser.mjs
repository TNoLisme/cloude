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
try{
 stage='national-id';const customerContext=await browser.newContext({locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});const page=await pageIn(customerContext);
 await login(page,'qa-sender','0900000011','customer');await page.getByRole('button',{name:'CCCD của tôi',exact:true}).click();await page.getByText('CCCD đã lưu: Chưa có thông tin',{exact:true}).waitFor();
 const value='777012345678';await page.getByLabel('CCCD mới (12 chữ số)',{exact:true}).fill(value);
 const saved=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/customers/me/national-id'&&r.request().method()==='POST');await page.getByRole('button',{name:'Lưu CCCD',exact:true}).click();const response=await saved;assert.equal(response.status(),200);assert.deepEqual(await response.json(),{nationalIdMasked:'********5678'});
 assert.equal(await page.getByLabel('CCCD mới (12 chữ số)',{exact:true}).inputValue(),'');await page.getByText('CCCD đã lưu: ********5678',{exact:true}).waitFor();
 await page.waitForFunction(()=>document.activeElement?.id==='customer-national-id'&&!document.activeElement.disabled);check('CCCD real self POST clears input, returns only mask and restores keyboard focus');
 assert.equal(sql("SELECT octet_length(national_id_enc) FROM banking.customer JOIN banking.app_user USING(user_id) WHERE username='qa-sender';"),'40');
 assert.equal(sql("SELECT count(*) FROM banking.audit_log a JOIN banking.app_user u ON u.user_id=a.actor_user_id WHERE u.username='qa-sender' AND a.action='CUSTOMER_NATIONAL_ID_CHANGED' AND a.after_state->>'reasonCode'='NATIONAL_ID_UPDATED';"),'1');check('CCCD ciphertext persisted by restricted runtime with durable C2');
 assert.equal(await page.evaluate(secret=>[localStorage,sessionStorage].some(store=>Object.keys(store).some(k=>String(store.getItem(k)).includes(secret))),value),false);
 await page.screenshot({path:join(output,'national-id-masked.png'),fullPage:true});await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.reload();await page.getByRole('button',{name:'CCCD của tôi',exact:true}).click();await page.getByText('CCCD đã lưu: ********5678',{exact:true}).waitFor();await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});check('Reload recovers only masked CCCD; Escape and storage privacy work');
 const other=await browser.newContext();const otherPage=await pageIn(other);await login(otherPage,'qa-receiver','0900000012','customer');await otherPage.getByRole('button',{name:'CCCD của tôi',exact:true}).click();await otherPage.getByText('CCCD đã lưu: Chưa có thông tin',{exact:true}).waitFor();check('Second owner sees its own absent ID, never the first owner mask');await other.close();await customerContext.close();

 stage='account-fixture';
 // Synthetic opening fixture only, before the lifecycle; never repair balances/status during assertions.
 const {createCipheriv,randomBytes,createHmac}=await import('node:crypto');const number='777000001999';const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',Buffer.from(secrets.APP_PII_AES_KEY_BASE64,'base64'),iv);const blob=Buffer.concat([iv,cipher.update(number,'utf8'),cipher.final(),cipher.getAuthTag()]);const hash=createHmac('sha256',Buffer.from(secrets.APP_HMAC_KEY_BASE64,'base64')).update(number).digest('hex');
 const accountId=sql(`INSERT INTO banking.account(customer_id,account_no_enc,account_no_hash,account_no_last4,available_balance,ledger_balance) SELECT customer_id,decode('${blob.toString('hex')}','hex'),'${hash}','1999',0,0 FROM banking.customer JOIN banking.app_user USING(user_id) WHERE username='qa-receiver' RETURNING account_id;`);assert.match(accountId,/^[1-9][0-9]*$/);check('Dedicated zero-balance synthetic account seeded before lifecycle');
 const adminContext=await browser.newContext();const admin=await pageIn(adminContext);await login(admin,'qa-admin','0900000022','staff');const checkerContext=await browser.newContext();const checker=await pageIn(checkerContext);await login(checker,'qa-checker','0900000023','staff');
 for(const [i,target] of ['LOCKED','ACTIVE','CLOSED'].entries()){
  stage='account-'+target;await admin.goto(origin+'/staff/accounts/'+accountId);await admin.getByLabel('Trạng thái đề nghị',{exact:true}).selectOption(target);await admin.getByRole('button',{name:'Đề xuất trạng thái',exact:true}).click();const proposal=await(await actionOtp(admin,'0900000022')).json();assert.equal(proposal.requestType,'ACCOUNT_STATUS_CHANGE');await admin.waitForURL('**/staff/approvals/'+proposal.approvalId);assert.equal(await admin.getByRole('button',{name:'Duyệt trạng thái',exact:true}).count(),0);
  await checker.goto(origin+'/staff/approvals/'+proposal.approvalId);await checker.getByRole('button',{name:'Duyệt trạng thái',exact:true}).click();const applied=await(await actionOtp(checker,'0900000023')).json();assert.equal(applied.status,'APPLIED');await checker.getByText('APPLIED',{exact:true}).waitFor();assert.equal(sql(`SELECT status||':'||status_version||':'||available_balance||':'||ledger_balance FROM banking.account WHERE account_id=${accountId};`),`${target}:${i+1}:0.00:0.00`);check('Real OTP maker/checker applies '+target+' with status version and unchanged money');
 }
 await admin.goto(origin+'/staff/accounts/'+accountId);await admin.getByText('Tài khoản đã đóng, không thể mở lại.',{exact:true}).waitFor();assert.equal(await admin.getByRole('button',{name:'Đề xuất trạng thái',exact:true}).count(),0);assert.equal(sql(`SELECT count(*) FROM banking.audit_log WHERE action='ACCOUNT_STATUS_CHANGED' AND entity_id='${accountId}';`),'3');check('CLOSED is terminal in production UI; each change has durable C2');await admin.screenshot({path:join(output,'account-closed.png'),fullPage:true});
 await adminContext.close();await checkerContext.close();assert.deepEqual(report.pageErrors,[]);assert(!report.network.some(r=>r.fromServiceWorker));report.status='PASS';
}catch(error){report.failure={stage,type:error.name};throw error;}finally{writeFileSync(join(output,'result.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
