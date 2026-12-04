import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
const [state, output] = process.argv.slice(2);
mkdirSync(output);
const config=JSON.parse(readFileSync(join(state,"config.json"),"utf8"));
const {chromium}=await import(pathToFileURL(process.env.VP03_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({channel:"chrome",headless:true});
const report={chrome:browser.version(),assertions:[],network:[]};
const check=(id,condition)=>{report.assertions.push({id,status:condition?"Pass":"Fail"});assert(condition,id);};
const context=await browser.newContext({viewport:{width:1440,height:900},locale:"vi-VN",timezoneId:"Asia/Ho_Chi_Minh"});
const page=await context.newPage();page.setDefaultTimeout(15000);
const origin="http://127.0.0.1:5189";
let posts=0;
page.on("request",r=>{if(r.method()==="POST"&&new URL(r.url()).pathname==="/api/v1/transfers")posts++;});
page.on("response",r=>{const u=new URL(r.url());if(u.pathname.startsWith("/api/v1/"))report.network.push({method:r.request().method(),path:u.pathname,status:r.status(),correlation:r.headers()["x-correlation-id"],requestId:r.headers()["x-request-id"],fromServiceWorker:r.fromServiceWorker()});});
async function click(path,name){const [r]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==="/api/v1"+path&&r.request().method()==="POST"),page.getByRole("button",{name,exact:true}).click()]);return r;}
async function capture(name){await page.screenshot({path:join(output,name+".png"),fullPage:true,animations:"disabled",mask:[page.getByLabel("Mật khẩu",{exact:true}),page.getByLabel("Mã OTP",{exact:true}),page.getByLabel("Số tài khoản người nhận",{exact:true})]});}
try{
  await page.goto(origin+"/login");
  await page.getByLabel("Tên đăng nhập",{exact:true}).fill("qa-sender");
  await page.getByLabel("Mật khẩu",{exact:true}).fill(config.secrets.APP_QA_PASSWORD);
  const login=await click("/auth/login","Đăng nhập");check("OTP challenge from real backend",login.status()===202);
  let otp;const corr=(await login.headerValue("x-correlation-id")).split(",")[0];
  for(let i=0;i<40;i++){
    const r=await fetch("http://127.0.0.1:18191/messages?destination=0900000011",{headers:{"X-QA-SMS-Token":config.secrets.QA_SMS_TOKEN}});
    otp=(await r.json()).find(m=>m.type==="OTP"&&m.correlationId===corr)?.otp;
    if(otp)break;await delay(200);
  }
  assert(otp);await page.getByLabel("Mã OTP",{exact:true}).fill(otp);
  check("Login session created",(await click("/auth/otp/verify","Xác minh OTP")).status()===200);
  await page.waitForURL(u=>u.pathname==="/customer");
  await page.goto(origin+"/customer/transfers/new");
  await page.locator("#transfer-source").click();
  await page.locator(".ant-select-dropdown:visible .ant-select-item-option-content").filter({hasText:"0011"}).click();
  await page.getByLabel("Số tiền (VND)",{exact:true}).fill("2000.00");
  await page.getByLabel("Nội dung",{exact:true}).fill("VP-09 response lost after commit");
  await page.getByLabel("Số tài khoản người nhận",{exact:true}).fill("000000000012");
  check("Recipient resolved",(await click("/transfer-recipients/resolve","Xác minh người nhận")).status()===200);
  await page.getByRole("button",{name:"Xem lại giao dịch",exact:true}).click();
  await page.getByRole("button",{name:"Xác nhận chuyển tiền",exact:true}).click();
  await page.getByRole("heading",{name:"Chưa xác định kết quả",exact:true}).waitFor();
  await capture("01-unknown-after-commit-process-killed");
  const flag="db.transfer-review-required.v1";
  check("Unknown retains generic warning",await page.evaluate(k=>localStorage.getItem(k),flag)==="1");
  for(let i=0;i<500&&!existsSync(join(state,"browser-restarted.json"));i++)await delay(200);
  assert(existsSync(join(state,"browser-restarted.json")),"Backend restart and replay must finish");
  const {reference}=JSON.parse(readFileSync(join(state,"browser-restarted.json"),"utf8"));
  await page.reload();
  await page.getByText("Có yêu cầu chuyển tiền cần kiểm tra kết quả.",{exact:true}).waitFor();
  await capture("02-reloaded-after-real-restart");
  check("Reload never resends original intent",posts===1);
  await page.goto(origin+"/customer/transfers/recovery");
  check("Reload drops in-memory reference",await page.getByLabel("Mã giao dịch",{exact:true}).inputValue()==="");
  await page.getByLabel("Mã giao dịch",{exact:true}).fill(reference);
  const [result]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname==="/api/v1/transfers/"+reference),page.getByRole("button",{name:"Kiểm tra trạng thái",exact:true}).click()]);
  check("Manual lookup after restart returns durable terminal",result.status()===200&&(await result.json()).status==="COMPLETED");
  check("Lost binding cannot automatically clear generic flag",await page.evaluate(k=>localStorage.getItem(k),flag)==="1");
  check("No automatic POST during reconciliation",posts===1);
  check("MSW disabled",await page.evaluate(async()=>!navigator.serviceWorker.controller&&(await navigator.serviceWorker.getRegistrations()).length===0));
  await capture("03-manual-get-terminal-warning-retained");
  report.status="Completed";
}catch(e){report.status="Failed";report.failure={type:e.name,message:e.message.split("\n")[0]};await capture("failure-state").catch(()=>{});process.exitCode=1;}
finally{writeFileSync(join(output,"result.json"),JSON.stringify(report,null,2)+"\n");await browser.close();}
