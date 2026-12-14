const { chromium } = require(require("node:path").resolve(".tmp/ai-v4-tools/node_modules/playwright"));
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = "http://127.0.0.1:5196";
const log = { calls: [], screens: [], errors: [] };
const now = "2026-12-13T02:15:00Z";
const correlationId = "0f8fad5b-d9cb-469f-a165-70867728950e";
const rows = [
  ["101","11","23"], ["102","22","11"], ["103","22","23"]
].map(([approvalId, makerId, targetId]) => ({
  approvalId, maker:{ userId: makerId, displayName: "Nhân viên " + makerId },
  targetId, requestType: "ROLE_CHANGE", targetType:"APP_USER",status:"PENDING",createdAt: now, correlationId
}));
Object.assign(rows[0],{requestType:"LIMIT_CHANGE",targetType:"CUSTOMER",status:"APPLIED"});
const flags=["LARGE_VALUE","HIGH_FREQUENCY"].map((type,i)=>({flagId:String(2-i),transferReference:"TXN20261213TEST000"+i,customerId:"31",rule:{type,code:type+"_TRANSFER",version:1},severity:i?"MEDIUM":"HIGH",status:"OPEN",correlationId,createdAt:now}));
const assessments=["WARNING","NO_WARNING","WARNING"].map((finalStatus,i)=>({assessmentId:String(3-i),draftId:"sample",customerId:"31",sourceAccountId:"10",sourceAccountMasked:"**** **** 0103",destinationAccountMasked:"**** **** 0101",evaluationPhase:i===2?"RULE_ONLY":"COMBINED",amount:i===2?"1250000.00":"25000000.00",currency:"VND",purposeCategory:i?"INVOICE":"UNKNOWN",purposeSelfDeclared:!!i,finalStatus,ruleStatus:finalStatus,ruleReasons:[],classifierStatus:i===2?"DISABLED":"SUCCESS",classifierScore:[0.82,0.12,null][i],contributingSources:[],totalDurationMs:5,assessedAt:now,correlationId}));
const audits=["AUTH_LOGIN_SUCCESS","AUTH_CHALLENGE_CREATED","AUTH_LOGIN_FAILED"].map((action,i)=>({auditId:String(298-i),occurredAt:now,recordedAt:now,actor:{type:"USER",userId:"13",role:i?"PRE_AUTH":"OPERATIONS"},action,entity:{type:i===1?"AUTH_CHALLENGE":"APP_USER",id:i===1?correlationId:"13"},correlationId,outcome:i===2?"FAILURE":"SUCCESS",recordHash:"test",hashVersion:1}));
const list = items => ({items,page:{number:0,size:20,totalElements:items.length,totalPages:items.length?1:0,first:true,last:true},asOf:now});
(async()=>{
 const browser=await chromium.launch({headless:true});
 log.browser=browser.version();
 try {
 for(const [key,title] of Object.entries({approvals:"Thay đổi hạn mức","maker-checker":"Thay đổi hạn mức",risk:"Chuyển tiền giá trị lớn",advisory:"Có cảnh báo",audit:"Đăng nhập thành công"})){
 const roles=["ADMIN"], privileges=["CHECKER"];
 const page=await browser.newPage({serviceWorkers:"block",viewport:{width:1440,height:980}});
 page.on("pageerror",err=>log.errors.push(err.message));
 await page.route(url=>url.pathname.startsWith("/api/"),async route=>{
   const { pathname,searchParams:q,search }=new URL(route.request().url());
   const method=route.request().method();
   log.calls.push({key,method,path:pathname+search});
   if(method!=="GET") return route.abort();
   const path=pathname.slice("/api/v1".length);
   let data;
   if(path==="/auth/session") data={user:{userId:"11",customerId:null,userType:"STAFF",roles,privileges,displayName:"Nhân viên 11"},session:{idleExpiresAt:new Date(Date.now()+1800000).toISOString(),absoluteExpiresAt:new Date(Date.now()+28800000).toISOString(),deviceTrusted:true,csrfToken:"synthetic"},correlationId};
   if(path==="/admin/approvals") data=list(rows.filter(row=>(!q.has("makerId") || q.get("makerId")===row.maker.userId) && (!q.has("status") || q.get("status")===row.status)));
   if(path.startsWith("/admin/approvals/") && key==="approvals"){
     const row=rows.find(x=>path.endsWith("/"+x.approvalId));
     if(row)data={...row,payload:{targetUserId:row.targetId,operation:"ASSIGN_ROLE",roleCode:"OPERATIONS"}};
   }
   if(path==="/audit")data=list(audits);
   if(path==="/fraud-flags")data=list(flags);
   if(path==="/admin/advisory-assessments")data=list(assessments);
   await route.fulfill({status:data?200:503,json:data??{code:"SERVICE_UNAVAILABLE",status:503,title:"No fixture",timestamp:now,correlationId,retryable:false}});
 });
 page.setDefaultTimeout(30000);
 await page.goto(base+"/staff/"+key);
 const panel=page.locator(".panel").filter({hasText:title}).last();
 await panel.waitFor();
 assert.doesNotMatch(await panel.innerText(),/LIMIT_CHANGE|ROLE_CHANGE|APPLIED|PENDING|LARGE_VALUE|HIGH_FREQUENCY|COMBINED|RULE_ONLY|NO_WARNING|AUTH_LOGIN|PRE_AUTH|SUCCESS/);
 for(const width of [1440,768,360]){
   await page.setViewportSize({width,height:1000});
   await panel.screenshot({path:__dirname+"/"+key+"-"+width+".png",animations:"disabled"});
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
   log.screens.push({key,width,overflow});
   assert.equal(overflow,false);
   const tops=await panel.getByRole("button",{name:/^(Trước|Sau)$/}).evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
   assert.equal(tops.length,2);
   assert.equal(tops[0],tops[1]);
 }
 if(key==="approvals"){
   await page.getByRole("link",{name:/#103/}).click();
   await page.getByRole("button",{name:"Phê duyệt",exact:true}).waitFor();
 }
 await page.close();
 }
 assert(log.calls.every(c=>c.method==="GET"));
 assert.deepEqual(log.errors,[]);
 log.pass=true;
 } finally {
 fs.writeFileSync(__dirname+"/browser.json",JSON.stringify(log,null,2));
 await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
