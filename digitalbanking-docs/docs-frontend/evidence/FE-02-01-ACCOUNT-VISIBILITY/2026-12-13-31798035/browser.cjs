const {chromium}=require(require("node:path").resolve(".tmp/ai-v4-tools/node_modules/playwright"));
const fs=require("node:fs"),assert=require("node:assert/strict");
const full="000000003001",log={checks:[],errors:[],network:[]};
(async()=>{
 const browser=await chromium.launch({headless:true});log.version=browser.version();
 try{
  for(const width of [1440,768,360]){
   const page=await browser.newPage({viewport:{width,height:1000}});
   page.setDefaultTimeout(18000);
   page.on("pageerror",e=>log.errors.push(e.message));
   await page.route(url=>url.pathname.startsWith("/api/"),r=>{log.network.push(new URL(r.request().url()).pathname);return r.abort()});
   const go=path=>page.goto("http://127.0.0.1:5196"+path+"?uiuxPreview=v1");
   const btn=name=>page.getByRole("button",{name,exact:true});
   const noLeak=async()=>{assert(!(await page.locator("body").innerHTML()).includes(full),"full number still in DOM")};
   const shot=async(name,loc)=>{
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    assert(!overflow,name+" overflow");
    if(loc)await loc.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));if(width!==768 && loc)await loc.screenshot({path:__dirname+"/"+name+"-"+width+".png",animations:"disabled"});
    assert(await page.evaluate(n=>![...Object.values(localStorage),...Object.values(sessionStorage),location.href].some(v=>v.includes(n)),full));
    log.checks.push({name,width,overflow});
   };
   await go("/customer");
   const card=page.getByRole("region",{name:"Tài khoản VND",exact:true});
   await btn("Hiện số tài khoản").waitFor(); await noLeak(); await shot("home",card);
   await btn("Hiện số tài khoản").click();await card.getByText(full,{exact:true}).waitFor();
   await btn("Hiện số dư").waitFor();
   await btn("Ẩn số tài khoản").click();await noLeak();
   await btn("Xem thông tin tài khoản").click();
   const info=page.getByRole("region",{name:"Tài khoản nguồn",exact:true});
   await btn("Hiện số dư và số tài khoản").waitFor(); await noLeak(); await shot("account",info);
   await btn("Hiện số dư và số tài khoản").click();
   assert((await info.innerText()).includes(full));
   assert((await info.innerText()).includes("25.000.000"));await shot("account-visible",info);
   assert((await page.locator("#account-history-account").textContent()).includes(full));
   await btn("Ẩn số dư và số tài khoản").click();await noLeak();assert(!(await info.innerText()).includes("25.000.000"));
   await go("/customer/profile");await page.getByText(full,{exact:true}).waitFor();
   assert.equal(await btn("Hiện số tài khoản").count(),0);await shot("profile",page.getByRole("region",{name:"Tài khoản cá nhân"}));
   await go("/customer/transfers/new");
   const input=page.locator("#transfer-source");
   await btn("Hiện số tài khoản nguồn").waitFor();
   await input.press("ArrowDown");await noLeak();await page.keyboard.press("Escape");
   await btn("Hiện số tài khoản nguồn").click();await input.press("ArrowDown");
   await page.getByText(full+" · 25.000.000 ₫",{exact:true}).last().waitFor();
   await page.keyboard.press("Enter");await btn("Ẩn số tài khoản nguồn").click();await noLeak();
   await shot("transfer",btn("Hiện số tài khoản nguồn").locator(".."));
   await go("/customer/history");
   await btn("Hiện số tài khoản").waitFor();await noLeak();
   await btn("Hiện số tài khoản").click();assert((await page.locator("#history-account").textContent()).includes(full));
   await btn("Thu gọn bộ lọc").click();await noLeak();await btn("Mở rộng bộ lọc").click();
   await page.getByText("**** **** 4821",{exact:true}).waitFor();await shot("history",btn("Hiện số tài khoản").locator(".."));
   await go("/customer/limits");await btn("Hiện số tài khoản").waitFor();await noLeak();
   const limit=page.locator("#limit-account");
   await btn("Hiện số tài khoản").click();await limit.press("ArrowDown");await page.getByText(full,{exact:true}).last().waitFor();
   await page.keyboard.press("Escape");await btn("Ẩn số tài khoản").click();await noLeak();
   await shot("limits",btn("Hiện số tài khoản").locator(".."));
   await go("/security/devices");await page.getByRole("heading",{name:"Bảo mật",exact:true}).first().waitFor();
   assert.equal(await page.getByText("Về khu vực làm việc",{exact:true}).count(),0);
   await page.getByRole("link",{name:"Trang chủ",exact:true}).first().waitFor();
   log.checks.push({name:"security",width});
   await page.close();
  }
  assert.deepEqual(log.errors,[]);assert.deepEqual(log.network,[]);log.pass=true;
 }finally{fs.writeFileSync(__dirname+"/browser.json",JSON.stringify(log,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
