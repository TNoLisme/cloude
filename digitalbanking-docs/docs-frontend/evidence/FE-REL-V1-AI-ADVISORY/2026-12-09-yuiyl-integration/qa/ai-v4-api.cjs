const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const dir=path.join(os.tmpdir(),'cloude-ai-v4-20261209');
const secret=JSON.parse(fs.readFileSync(path.join(dir,'secrets.json')));
const out='C:/Users/ADMIN/.codex/worktrees/ai-v4-integration/cloude/digitalbanking-docs/docs-frontend/evidence/FE-REL-V1-AI-ADVISORY/2026-12-09-yuiyl-integration';
const origin='http://localhost:5194',base='http://127.0.0.1:18390/api/v1';
const rows=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function request(a,p,body,extra={}){
 const r=await fetch(base+p,{method:body===undefined?'GET':'POST',headers:{Origin:origin,...(a.cookies?{Cookie:a.cookies}:{}),...(body?{'Content-Type':'application/json'}:{}),...(a.csrf?{'X-CSRF-Token':a.csrf}:{}),...extra},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const cookies=r.headers.getSetCookie();if(cookies.length)a.cookies=cookies.map(x=>x.split(';')[0]).join('; ');
 let data;try{data=await r.json();}catch{data=null;}
 if(data?.session?.csrfToken)a.csrf=data.session.csrfToken;
 return {status:r.status,data};
}
async function otp(phone){for(let i=0;i<20;i++){const r=await fetch('http://127.0.0.1:18391/messages?destination='+phone,{headers:{'X-QA-SMS-Token':secret.token}});const m=(await r.json()).find(x=>x.type==='OTP');if(m)return m.otp;await sleep(300);}throw Error('SMS missing');}
async function login(user,phone){const a={};let r=await request(a,'/auth/login',{username:user,password:secret.password,deviceFingerprint:crypto.randomUUID()});assert.equal(r.status,202);r=await request(a,'/auth/otp/verify',{challengeId:r.data.challenge.challengeId,otp:await otp(phone)});assert.equal(r.status,200);await request(a,'/auth/session');return a;}
async function check(id,work){const t=Date.now();try{const detail=await work();rows.push({id,status:'PASS',elapsedMs:Date.now()-t,...detail});console.log(id+' PASS');}catch(e){rows.push({id,status:'FAIL',error:e.message,elapsedMs:Date.now()-t});console.log(id+' FAIL '+e.message.slice(0,160));}fs.writeFileSync(out+'/api-results.json',JSON.stringify({source:'c6d976d0 + test-only acceptance matrix',transport:'local HTTP',provider:'controlled HTTP double, not hosted SystemOne',rows},null,2));}
async function mode(options){await fetch('http://127.0.0.1:18485/_mode',{method:'POST',body:JSON.stringify({score:.9,http:200,delay:0,invalid:false,...options})});}
async function accounts(a){const r=await request(a,'/accounts');assert.equal(r.status,200);return r.data.items;}
async function assess(a,source,dest,amount,include=false){await request(a,'/auth/session');const draft=crypto.randomUUID();const r=await request(a,'/transfer-risk-assessment',{sourceAccountId:source,destination:{accountNumber:dest},amount,currency:'VND',purposeCategory:'UNKNOWN',draftId:draft,includeClassifier:include},{'X-Advisory-Capability':'scenarios-v4'});assert.equal(r.status,200);assert.deepEqual(Object.keys(r.data).sort(),['status','warningLevel','reasons','correlationId','caseCode','questionCode'].sort());return {response:r.data,draft};}
async function transfer(a,source,dest,amount){await request(a,'/auth/session');const key=crypto.randomUUID(),draft=crypto.randomUUID(),body={sourceAccountId:source,destination:{accountNumber:dest},amount,currency:'VND',purposeCategory:'UNKNOWN',advisoryDraftId:draft,description:'AI-V4-SYNTHETIC'};
 const r=await request(a,'/transfers',body,{'Idempotency-Key':key});assert.equal(r.status,201);assert.equal(r.data.status,'COMPLETED');return {r,key,body};}
async function main(){
 const h=await login('qa-history-sender','0900000014'),admin=await login('qa-admin','0900000022');
 const ha=await accounts(h),hs=ha.find(x=>x.accountNumberLast4==='0016').accountId;
 for(const c of [{id:'C1',dest:'000000000015',amount:'8000000.00'},{id:'Burst',dest:'000000000018',amount:'999999.00'},{id:'C3',dest:'000000000017',amount:'1000000.00'},{id:'C4',dest:'000000000018',amount:'1000000.00'}])await check('rule-'+c.id,async()=>{const r=await assess(h,hs,c.dest,c.amount);assert.equal(r.response.warningLevel,'YELLOW');assert.equal(r.response.caseCode,c.id==='Burst'?null:c.id);if(c.id==='Burst')assert.deepEqual(r.response.reasons,['UNUSUAL_TRANSFER_BURST']);return r;});
 for(const score of [.6999,.7,.8999,.9])await check('provider-score-'+score,async()=>{await mode({score});const r=await assess(h,hs,'000000000015','8000000.00',true);assert.equal(r.response.warningLevel,score<.7?'NONE':score<.9?'YELLOW':'RED');if(score<.7){assert.equal(r.response.caseCode,null);assert.equal(r.response.questionCode,null);}return r;});
 for(const [id,options] of [['HTTP_ERROR',{http:503}],['INVALID_RESPONSE',{invalid:true}],['TIMEOUT',{delay:5}]])await check('provider-fallback-'+id,async()=>{await mode(options);const r=await assess(h,hs,'000000000015','8000000.00',true);assert.equal(r.response.warningLevel,'YELLOW');assert.equal(r.response.caseCode,'C1');return r;});await mode({score:.9});
 await check('customer-staff-denial',async()=>{assert.equal((await request(h,'/admin/advisory-assessments')).status,403);});
 const sender=await login('qa-sender','0900000011'),receiver=await login('qa-receiver','0900000012');
 const sa=(await accounts(sender)).find(x=>x.accountNumberLast4==='0011'),ra=(await accounts(receiver)).find(x=>x.accountNumberLast4==='0012');
 let first;
 await check('C2-real-transfer-setup',async()=>{first=await transfer(sender,sa.accountId,'000000000012','100000.00');return {reference:first.r.data.reference};});
 await check('transfer-replay',async()=>{assert.ok(first);await request(sender,'/auth/session');const r=await request(sender,'/transfers',first.body,{'Idempotency-Key':first.key});assert.ok([200,201].includes(r.status));assert.equal(r.data.reference,first.r.data.reference);});
 await check('transfer-conflict',async()=>{assert.ok(first);assert.equal((await request(sender,'/transfers',{...first.body,amount:'100001.00'},{'Idempotency-Key':first.key})).status,409);});
 await check('rule-C2',async()=>{const r=await assess(sender,sa.accountId,'000000000012','1000000.00');assert.equal(r.response.caseCode,'C2');assert.equal(r.response.questionCode,'SECOND_TRANSFER_ESCALATION');return r;});
 await check('C5-real-transfer-setup',async()=>{const r=await transfer(sender,sa.accountId,'000000000012','1000000.00');return {reference:r.r.data.reference};});
 await check('rule-C5',async()=>{const r=await assess(receiver,ra.accountId,'000000000015','1000000.00');assert.equal(r.response.caseCode,'C5');assert.equal(r.response.questionCode,'RECENT_INCOMING_FORWARD');return r;});
 await check('balance-exact-after-replay',async()=>{const s=(await accounts(sender)).find(x=>x.accountId===sa.accountId),r=(await accounts(receiver)).find(x=>x.accountId===ra.accountId);assert.equal(Number(sa.availableBalance)-Number(s.availableBalance),1100000);assert.equal(Number(r.availableBalance)-Number(ra.availableBalance),1100000);return {senderDelta:'-1100000.00',receiverDelta:'1100000.00'};});
 await check('staff-trace-persists',async()=>{for(let i=0;i<20;i++){const r=await request(admin,'/admin/advisory-assessments');if(r.status===200&&r.data.items?.length){fs.writeFileSync(out+'/staff-trace-sample.json',JSON.stringify(r.data,null,2));return {count:r.data.items.length};}await sleep(250);}throw Error('No trace');});
 const failed=rows.filter(x=>x.status==='FAIL');console.log(JSON.stringify({passed:rows.length-failed.length,failed:failed.length}));if(failed.length)process.exitCode=1;
}
main().catch(e=>{console.log('SETUP_FAIL '+e.message.slice(0,160));process.exitCode=1;});
