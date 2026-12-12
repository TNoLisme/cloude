const {chromium}=require(require('path').resolve('.tmp/ai-v4-tools/node_modules/playwright'));
const fs=require('fs'),assert=require('assert/strict');
const out='digitalbanking-docs/docs-frontend/evidence/FE-04-01-TX-READABILITY/2026-12-12-31798035';
const root='http://127.0.0.1:5199';
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true}),results=[];
try{for(const width of [1440,768,360]){
 const p=await b.newPage({viewport:{width,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{const orig=window.fetch;window.fetch=async(input,init)=>{const u=new URL(typeof input==='string'?input:input.url??input.href,location.origin);if(/^\/api\/v1\/transactions\/TXN/.test(u.pathname))return Response.json({reference:'TXN20261113A1B2C3D4',direction:'DEBIT',amount:'15000000.00',currency:'VND',status:'COMPLETED',counterparty:{displayName:'Nguyễn Thị B — Người nhận tổng hợp',accountNumberMasked:'**** **** 4821'},description:'Thanh toán chi phí sinh hoạt',purposeCategory:'UNKNOWN',createdAt:'2026-11-13T03:00:00Z',completedAt:'2026-11-13T03:01:00Z',sourceAccount:{accountId:'3001',accountNumberMasked:'**** **** 3001',accountNumberLast4:'3001'},destinationAccount:{accountId:'3003',accountNumberMasked:'**** **** 4821',accountNumberLast4:'4821'},correlationId:'fixture-only'});return orig(input,init);};});
 const checkOverflow=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const checkBack=async locator=>{await locator.waitFor();assert(await locator.locator('.anticon-arrow-left').count());const bg=await locator.evaluate(e=>getComputedStyle(e).backgroundColor);assert(!['rgb(255, 255, 255)','rgba(0, 0, 0, 0)'].includes(bg));await locator.focus();assert(await locator.evaluate(e=>document.activeElement===e));};
 await p.goto(root+'/customer/history?uiuxPreview=v1&accountId=3001&minAmount=1000.00');
 const list=p.getByRole('region',{name:'Danh sách giao dịch',exact:true});await list.waitFor();
 assert((await list.locator('[data-flow="out"]').innerText()).startsWith('−'));
 assert.equal(await list.locator('[data-flow="out"]').evaluate(e=>getComputedStyle(e).color),'rgb(181, 58, 58)');
 await p.getByLabel('Chiều giao dịch',{exact:true}).selectOption('CREDIT');await p.getByRole('button',{name:'Lọc',exact:true}).click();await list.locator('[data-flow="in"]').waitFor();
 assert((await list.locator('[data-flow="in"]').innerText()).startsWith('+'));assert.equal(await list.locator('[data-flow="in"]').evaluate(e=>getComputedStyle(e).color),'rgb(35, 122, 82)');
 await list.getByRole('button').first().click();await p.getByRole('heading',{name:'Thông tin giao dịch',exact:true}).waitFor();
 const detail=p.getByRole('region',{name:'Thông tin giao dịch',exact:true});
 assert.equal(await detail.getByText('Trạng thái',{exact:true}).count(),0);assert.equal(await detail.getByText('Chiều giao dịch',{exact:true}).count(),0);assert.equal(await detail.getByText('Tạo lúc',{exact:true}).count(),0);
 assert(await detail.getByText('Thời gian giao dịch',{exact:true}).isVisible());assert(await detail.locator('time').getAttribute('datetime'));
 await checkOverflow();const back=p.getByRole('button',{name:'Về lịch sử',exact:true});await checkBack(back);
 await p.screenshot({path:`${out}/detail-debit-${width}.png`,fullPage:true});await back.press('Enter');await list.waitFor();assert.equal(new URL(p.url()).searchParams.get('direction'),'CREDIT');assert.equal(new URL(p.url()).searchParams.get('minAmount'),'1000.00');
 await p.goto(root+'/customer?uiuxPreview=v1');const home=p.locator('main [data-flow="out"]');await home.waitFor();assert.equal(await home.evaluate(e=>getComputedStyle(e).color),'rgb(181, 58, 58)');await p.getByRole('button',{name:'Xem 5 giao dịch nhận tiền gần nhất',exact:true}).click();await p.locator('main [data-flow="in"]').waitFor();await checkOverflow();
 await p.goto(root+'/customer/accounts/3001?uiuxPreview=v1');await checkBack(p.getByRole('button',{name:'Quay lại danh sách',exact:true}));await checkOverflow();
 assert.deepEqual(errors,[]);results.push({width,listDebitRed:true,listCreditGreen:true,detailNoStatusOrDirection:true,createdAtRelabelled:true,backIconBackgroundKeyboardAndFilters:true,homeBothFlows:true,noOverflow:true,pageErrors:errors});await p.close();
 for(const direction of ['CREDIT','INTERNAL']){
  const q=await b.newPage({viewport:{width,height:1000}});
  await q.addInitScript(({direction})=>{const orig=window.fetch;window.fetch=async(input,init)=>{const u=new URL(typeof input==='string'?input:input.url??input.href,location.origin);if(/^\/api\/v1\/transactions\/TXN/.test(u.pathname))return Response.json({reference:'TXN20261113A1B2C3D4',direction,amount:'99999999999999999.25',currency:'VND',status:'COMPLETED',counterparty:{displayName:'Người giao dịch tổng hợp với tên dài để kiểm tra bố cục trên màn hình nhỏ',accountNumberMasked:'**** **** 4821'},description:'Nội dung giao dịch tổng hợp rất dài, giữ đầy đủ nội dung và xuống dòng để người dùng dễ đọc. '.repeat(4),purposeCategory:'UNKNOWN',createdAt:'2026-11-13T03:00:00Z',completedAt:'2026-11-13T03:01:00Z',sourceAccount:{accountId:'3001',accountNumberMasked:'**** **** 3001',accountNumberLast4:'3001'},destinationAccount:{accountId:'3003',accountNumberMasked:'**** **** 4821',accountNumberLast4:'4821'},correlationId:'fixture-only'});return orig(input,init);};},{direction});
  await q.goto(root+'/customer/history/TXN20261113A1B2C3D4?uiuxPreview=v1');const a=q.locator('main [data-flow]');await a.waitFor();const txt=await a.innerText();assert(txt.endsWith(',25 ₫'));assert(txt.startsWith(direction==='CREDIT'?'+':'99.'));assert.equal(await a.evaluate(e=>getComputedStyle(e).color),direction==='CREDIT'?'rgb(35, 122, 82)':'rgb(23, 59, 94)');assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await q.screenshot({path:`${out}/detail-${direction.toLowerCase()}-${width}.png`,fullPage:true});results.push({width,direction,syntheticFetchStub:true,exactFractionAndLongText:true,noOverflow:true});await q.close();
 }
}
fs.writeFileSync(out+'/browser-result.json',JSON.stringify({browser:await b.version(),results},null,2));console.log(JSON.stringify(results));}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
