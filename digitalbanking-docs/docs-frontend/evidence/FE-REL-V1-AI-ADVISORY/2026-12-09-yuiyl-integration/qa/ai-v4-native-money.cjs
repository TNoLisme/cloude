const {chromium}=require('./ai-v4-tools/node_modules/playwright');
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict');
const secret=JSON.parse(fs.readFileSync(path.join(os.tmpdir(),'cloude-ai-v4-20261209/secrets.json')));
const out='C:/Users/ADMIN/.codex/worktrees/ai-v4-integration/cloude/digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration';
const rows=[];let browser,activePage;
async function otp(phone){const r=await fetch('http://127.0.0.1:18391/messages?destination='+phone,{headers:{'X-QA-SMS-Token':secret.token}});return (await r.json()).find(x=>x.type==='OTP')?.otp;}
async function login(user,phone){const c=await browser.newContext({baseURL:"http://localhost:5194",viewport:{width:1440,height:1000}});const p=await c.newPage();activePage=p;p.setDefaultTimeout(60000);await p.goto('http://localhost:5194/login');await p.getByLabel('Tên đăng nhập',{exact:true}).fill(user);await p.getByLabel('Mật khẩu',{exact:true}).fill(secret.password);await p.getByRole('button',{name:'Đăng nhập',exact:true}).click();await p.getByLabel('Mã OTP',{exact:true}).waitFor();await p.getByLabel('Mã OTP',{exact:true}).fill(await otp(phone));await p.getByRole('button',{name:'Xác minh OTP',exact:true}).click();await p.waitForURL('**/customer');assert.ok((await c.cookies()).some(x=>x.name==='DB_SESSION'&&x.httpOnly));return {c,p};}
async function check(id,work){try{const detail=await work();rows.push({id,status:'PASS',...detail});console.log(id+' PASS');}catch(e){if(activePage&&!activePage.url().includes('/login')){await activePage.screenshot({path:out+'/failed-'+id+'.png'});fs.writeFileSync(out+'/failed-'+id+'.txt',await activePage.locator('body').innerText());} rows.push({id,status:'FAIL',error:e.message.slice(0,500)});console.log(id+' FAIL '+e.message.slice(0,120));}fs.writeFileSync(out+'/native-money-results.json',JSON.stringify({transport:'real browser + local HTTP API, MSW off',provider:'controlled HTTP provider double',rows},null,2));}
async function review(p,dest,amount){await p.goto('http://localhost:5194/customer/transfers/new');await p.getByRole('combobox',{name:'Tài khoản nguồn',exact:true}).click();await p.locator('.ant-select-dropdown:visible .ant-select-item-option').first().click();await p.getByLabel('Số tài khoản người nhận',{exact:true}).fill(dest);await p.getByLabel('Số tiền (VND)',{exact:true}).fill(amount);const pending=p.waitForResponse(r=>r.url().endsWith('/transfer-risk-assessment')&&r.request().method()==='POST',{timeout:20000});await p.getByRole('button',{name:'Tiếp tục',exact:true}).click();pending.catch(()=>{});return null;}
async function main(){browser=await chromium.launch({channel:'chrome',headless:true});const h=await login('qa-history-sender','0900000014');
 for(const [code,dest,amount] of [['C3','000000000017','1000000'],['C4','000000000018','1000000'],['C1','000000000015','8000000'],['Burst','000000000018','999999']])await check('browser-'+code,async()=>{const r=await review(h.p,dest,amount);assert.equal(r.caseCode,code==='Burst'?null:code);assert.equal(r.warningLevel,'RED');assert.equal(await h.p.locator('fieldset').count(),0);await h.p.getByRole('alert').waitFor();await h.p.screenshot({path:out+'/browser-'+code+'.png'});return {response:r};});
 await check('browser-responsive',async()=>{await h.p.setViewportSize({width:360,height:800});assert.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await h.p.screenshot({path:out+'/browser-mobile.png'});});
 await check('browser-customer-staff-denied',async()=>{const r=await h.p.request.get('/api/v1/admin/advisory-assessments');assert.equal(r.status(),403);});
 const sender=await login('qa-sender','0900000011');
 await check('browser-C2-setup-new-pair',async()=>{const session=await (await sender.p.request.get('/api/v1/auth/session')).json();const accounts=await (await sender.p.request.get('/api/v1/accounts')).json();const source=accounts.items.find(x=>x.accountNumberLast4==='0011').accountId;const r=await sender.p.request.post('/api/v1/transfers',{headers:{'X-CSRF-Token':session.session.csrfToken,'Idempotency-Key':crypto.randomUUID(),Origin:'http://localhost:5194'},data:{sourceAccountId:source,destination:{accountNumber:'000000000017'},amount:'100000.00',currency:'VND',description:'AI-V4-BROWSER-C2'}});assert.equal(r.status(),201);assert.equal((await r.json()).status,'COMPLETED');});
 await check('browser-C2-question',async()=>{const r=await review(sender.p,'000000000017','1000000');assert.equal(r.caseCode,'C2');await sender.p.getByRole('group',{name:/Có ai đang yêu cầu/}).waitFor();await sender.p.getByLabel('Không',{exact:true}).check();await sender.p.getByText('Bạn vẫn nên kiểm tra lại thông tin người nhận và mục đích chuyển tiền.',{exact:true}).waitFor();await sender.p.screenshot({path:out+'/browser-C2.png'});});
 const receiver=await login('qa-receiver','0900000012');
 await check('browser-C5-question',async()=>{const r=await review(receiver.p,'000000000015','1000000');assert.equal(r.caseCode,'C5');assert.equal(await receiver.p.locator('fieldset').count(),1);await receiver.p.getByLabel('Không chắc',{exact:true}).check();await receiver.p.getByText(/Hãy xác minh yêu cầu qua kênh liên hệ độc lập/).waitFor();await receiver.p.screenshot({path:out+'/browser-C5.png'});});
 console.log(JSON.stringify({passed:rows.filter(x=>x.status==='PASS').length,failed:rows.filter(x=>x.status==='FAIL').length}));if(rows.some(x=>x.status==='FAIL'))process.exitCode=1;
}

async function moneyMain(){
 browser=await chromium.launch({channel:'chrome',headless:true});
 const a=await login('qa-sender','0900000011'),posts=[];a.p.on('request',r=>{if(r.url().endsWith('/transfers')&&r.method()==='POST')posts.push({body:r.postDataJSON(),headers:r.headers(),at:Date.now()});});
 const before=await (await a.p.request.get('/api/v1/accounts')).json();
 await fetch('http://127.0.0.1:18485/_mode',{method:'POST',body:JSON.stringify({score:.9,http:200,invalid:false,delay:5})});
 await check('native-pending-confirm-OTP',async()=>{
  await review(a.p,'000000000015','10000001');
  const t=Date.now();await a.p.getByRole('button',{name:'Xác nhận chuyển tiền',exact:true}).click();
  await a.p.getByLabel('Mã OTP',{exact:true}).waitFor();
  assert.ok(posts.length>=1);assert.ok(posts[0].at-t<4000);
  await a.p.getByLabel('Mã OTP',{exact:true}).fill(await otp('0900000011'));
  await a.p.getByRole('button',{name:'Xác minh OTP',exact:true}).click();
  await a.p.getByText('Chuyển tiền thành công',{exact:true}).waitFor();
  assert.equal(posts.length,2);assert.deepEqual(posts[0].body,posts[1].body);assert.equal(posts[0].headers['idempotency-key'],posts[1].headers['idempotency-key']);
  await a.p.screenshot({path:out+'/native-OTP-receipt.png'});
  fs.writeFileSync(out+'/native-transfer-binding.json',JSON.stringify({draftId:posts[1].body.advisoryDraftId,sourceAccountId:posts[1].body.sourceAccountId,amount:posts[1].body.amount,purposeCategory:posts[1].body.purposeCategory??'UNKNOWN'},null,2));
  return {sameKey:true,sameBody:true,transferPosts:posts.length};
 });
 await check('native-OTP-replay-no-second-debit',async()=>{assert.equal(posts.length,2);const session=await (await a.p.request.get('/api/v1/auth/session')).json();const h={'X-CSRF-Token':session.session.csrfToken,'Idempotency-Key':posts[1].headers['idempotency-key'],Origin:'http://localhost:5194'};const r=await a.p.request.post('/api/v1/transfers',{headers:h,data:posts[1].body});assert.ok([200,201].includes(r.status()));const after=await (await a.p.request.get('/api/v1/accounts')).json();const id=posts[1].body.sourceAccountId;assert.equal(Number(before.items.find(x=>x.accountId===id).availableBalance)-Number(after.items.find(x=>x.accountId===id).availableBalance),10000001);return {reference:(await r.json()).reference,debit:'10000001.00'};});
 await fetch('http://127.0.0.1:18485/_mode',{method:'POST',body:JSON.stringify({score:.9,http:200,invalid:false,delay:0})});
 if(rows.some(x=>x.status==='FAIL'))process.exitCode=1;
}
moneyMain().catch(e=>{console.log('MONEY_SETUP_FAIL '+e.message.slice(0,150));process.exitCode=1;}).finally(async()=>{await browser?.close();});
