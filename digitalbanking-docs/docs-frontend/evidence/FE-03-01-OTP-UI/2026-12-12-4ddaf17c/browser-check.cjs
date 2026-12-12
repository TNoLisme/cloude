const {chromium} = require('./ai-v4-tools/node_modules/playwright');
const fs = require('node:fs'), assert = require('node:assert/strict');
const out = 'digitalbanking-docs/docs-frontend/evidence/FE-03-01-OTP-UI/2026-12-12-4ddaf17c';
(async()=>{
 const browser = await chromium.launch({channel:'chrome',headless:true});
 const results=[];
 try {
  for(const width of [1440,768,360]) {
   const page=await browser.newPage({viewport:{width,height:1000}}), errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:5199/customer/transfers/new?uiuxPreview=v1');
   await page.getByLabel('Số tài khoản người nhận',{exact:true}).waitFor();
   await page.evaluate(async()=>{
    const {worker}=await import('/src/mocks/browser.ts');
    const {http,HttpResponse}=await import('/node_modules/.vite/deps/msw.js');
    const {accounts,fixtureTime}=await import('/src/mocks/fixtures.ts');
    let verified=false;
    window.__resetOtp=()=>{verified=false;};
    window.__otpPosts=[]; window.__otpResends=0; window.__expireSoon=false;
    const challenge=()=>({challengeId:'11111111-2222-4333-8444-555555555555',purpose:'TRANSFER_STEP_UP',methods:['OTP'],expiresAt:new Date(Date.now()+(window.__expireSoon?1500:300000)).toISOString(),maxAttempts:5,remainingAttempts:5,maskedDestination:'******1234',channel:'SMS'});
    const problem=(code,status,extra={})=>HttpResponse.json({type:'https://fixture.invalid/error',title:'Fixture',status,code,detail:'Fixture',instance:'/api/v1/transfers',correlationId:'fixture-only',timestamp:new Date().toISOString(),retryable:false,...extra},{status});
    worker.use(
     http.post('*/api/v1/transfers',async({request})=>{
      const body=await request.json(); window.__otpPosts.push({body,key:request.headers.get('Idempotency-Key')});
      if(!verified)return problem('STEP_UP_REQUIRED',428,{challenge:challenge()});
      return HttpResponse.json({reference:'TXN20261212ABCDEFGH',status:'COMPLETED',amount:body.amount,currency:'VND',sourceAccount:accounts.items[0],destinationAccount:{accountId:'2',accountNumberMasked:'**** **** 0012',accountNumberLast4:'0012'},correlationId:'fixture-only',createdAt:fixtureTime,completedAt:fixtureTime},{status:201});
     }),
     http.post('*/api/v1/auth/step-up/verify',async({request})=>{
      const body=await request.json();
      if(body.otp!=='123456')return problem('AUTH_OTP_INVALID',401);
      verified=true; return HttpResponse.json({challengeId:challenge().challengeId,purpose:'TRANSFER_STEP_UP',status:'VERIFIED',verifiedAt:new Date().toISOString(),expiresAt:challenge().expiresAt,correlationId:'fixture-only'});
     }),
     http.post('*/api/v1/auth/challenges/:id/resend',()=>{window.__otpResends++;return HttpResponse.json({code:'AUTH_CHALLENGE_REQUIRED',challenge:challenge()},{status:202});})
    );
   });
   async function start(){
    await page.locator('#transfer-source').focus();
    await page.locator('#transfer-source').press('ArrowDown');
    await page.locator('.ant-select-item-option').first().click();
    await page.getByLabel('Số tài khoản người nhận',{exact:true}).fill('000000000012');
    await page.getByLabel('Số tiền (VND)',{exact:true}).fill('25000000');
    await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
    await page.getByRole('button',{name:'Xác nhận chuyển tiền',exact:true}).click();
    await page.getByRole('heading',{name:'Xác thực chuyển tiền',exact:true}).waitFor();
   }
   await start();
   const section=page.locator('[data-transfer-step="challenge"]'), otp=page.getByLabel('Mã OTP',{exact:true});
   await section.getByText('******1234',{exact:true}).waitFor();
   assert.equal(await section.locator('[aria-hidden="true"] > span').count()>0,true);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:`${out}/transfer-otp-${width}.png`,fullPage:true});
   if(width===1440)await section.screenshot({path:`${out}/otp-card.png`});
   await otp.fill('000000'); await otp.press('Enter');
   await page.getByRole('alert').waitFor();
   await page.waitForFunction(()=>document.getElementById('transfer-otp').value==='');
   await otp.fill('12345678');
   assert.equal(await section.locator('[aria-hidden="true"] span[data-active]').count(),8);
   await page.getByRole('button',{name:'Gửi lại OTP',exact:true}).click();
   await page.waitForFunction(()=>window.__otpResends===1&&!document.getElementById('transfer-otp').disabled);
   assert.equal(await otp.inputValue(),'');
   await otp.fill('123456'); await otp.press('Enter');
   await page.getByRole('heading',{name:'Chuyển tiền thành công',exact:true}).waitFor();
   const posts=await page.evaluate(()=>window.__otpPosts);assert.equal(posts.length,2);assert.deepEqual(posts[0],posts[1]);
   if(width===1440){
    await page.getByRole('button',{name:'Thực hiện giao dịch khác',exact:true}).click();
    await page.evaluate(()=>{window.__resetOtp();window.__expireSoon=true;});
    await start();
    await section.getByText('Mã OTP đã hết hạn. Vui lòng gửi lại mã nếu được phép hoặc hủy xác minh.',{exact:true}).waitFor();
    assert(await otp.isDisabled());
    assert(await section.getByRole('button',{name:'Xác minh OTP',exact:true}).isDisabled());
    await page.getByRole('button',{name:'Hủy xác minh',exact:true}).click();
    await page.getByText('Đã dừng xác minh trên trang; chưa tạo giao dịch.',{exact:true}).waitFor();
    assert.equal((await page.evaluate(()=>window.__otpPosts)).length,3);
   }
   assert.deepEqual(errors,[]);
   results.push({width,wrongOtp:true,resendClears:true,sixAndEightSlots:true,enterVerify:true,sameKeyAndBody:true,noOverflow:true,expiryAndCancel:width===1440?'PASS':'not repeated',pageErrors:errors});
   await page.close();
  }
  fs.writeFileSync(`${out}/browser-result.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
