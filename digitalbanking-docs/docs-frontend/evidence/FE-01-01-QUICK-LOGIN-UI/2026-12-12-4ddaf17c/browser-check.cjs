const { chromium } = require('./ai-v4-tools/node_modules/playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const out = 'digitalbanking-docs/docs-frontend/evidence/FE-01-01-QUICK-LOGIN-UI/2026-12-12-4ddaf17c';
(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  const results = [];
  try {
    for (const width of [1440,768,360]) {
      const page = await browser.newPage({viewport:{width,height:1000}});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('http://127.0.0.1:5199/login?authPreview=v2');
      await page.getByLabel('Tên đăng nhập', {exact:true}).waitFor();
      await page.evaluate(async () => {
        const ReactModule = await import('/node_modules/.vite/deps/react.js'); const React = ReactModule.default ?? ReactModule;
        const ReactDOM = await import('/node_modules/.vite/deps/react-dom_client.js'); const {createRoot} = ReactDOM.default ?? ReactDOM;
        const antdUrl = performance.getEntriesByType('resource').find(e => new URL(e.name).pathname.endsWith('/antd.js')).name;
        const {ConfigProvider} = await import(antdUrl);
        const {bankingTheme} = await import('/src/shared/ui/theme.ts');
        const {AuthSplitLayout} = await import('/src/features/auth/v2/AuthSplitLayout.tsx');
        const {V2LoginForm} = await import('/src/features/auth/v2/AuthScreens.tsx');
        // Isolated visual harness of the real components, no auth API or OS assertion.
        document.getElementById('root').remove();
        const host = document.createElement('div'); document.body.append(host);
        localStorage.setItem('db.trusted-credential.v1','11111111-1111-4111-8111-111111111111');
        window.__nativeCalls = [];
        window.__loginRoot = createRoot(host);
        const session = {loginWithDevice: username => {window.__nativeCalls.push(username); return new Promise(resolve => {window.__finishNative = resolve;});}};
        window.__renderNative = enabled => window.__loginRoot.render(React.createElement(ConfigProvider,{theme:bankingTheme},React.createElement(AuthSplitLayout,null,React.createElement(V2LoginForm,{session,nativeLogin:enabled}))));
        window.__renderNative(true);
      });
      const card = page.getByRole('button',{name:'Đăng nhập bằng PIN / sinh trắc / FIDO',exact:true});
      await card.waitFor();
      const primary = page.locator('button[type="submit"]');
      const a = await primary.boundingBox(), b = await card.boundingBox();
      assert(b.y - a.y - a.height >= 45, 'separate from primary button');
      assert(await card.locator('svg').count() === 2);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await card.focus();
      assert(await card.evaluate(el => el === document.activeElement));
      await primary.focus();
      await page.screenshot({path:`${out}/login-${width}.png`,fullPage:true});
      if(width===1440) {
        const top = await primary.boundingBox(), bottom = await card.boundingBox();
        await page.screenshot({path:`${out}/login-options.png`,clip:{x:top.x-12,y:top.y-12,width:top.width+24,height:bottom.y+bottom.height-top.y+24}});
      }
      await card.focus();
      await page.keyboard.press('Enter');
      await page.getByText('Vui lòng nhập tên đăng nhập.',{exact:true}).waitFor();
      assert.deepEqual(await page.evaluate(()=>window.__nativeCalls),[]);
      await page.getByLabel('Tên đăng nhập',{exact:true}).fill('visual_fixture');
      await card.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(()=>window.__nativeCalls.length===1);
      assert(await card.isDisabled()); assert(await primary.isDisabled());
      await page.evaluate(()=>window.__finishNative());
      await page.waitForFunction(()=>!document.querySelector('[aria-label="Đăng nhập bằng PIN / sinh trắc / FIDO"]').disabled);
      await page.evaluate(()=>window.__renderNative(false));
      await card.waitFor({state:'detached'});
      assert.deepEqual(errors,[]);
      results.push({width,gap:b.y-a.y-a.height,noHorizontalOverflow:true,keyboardAndUsernameValidation:true,pendingDisabled:true,capabilityHidden:true,pageErrors:errors});
      await page.close();
    }
    fs.writeFileSync(`${out}/browser-result.json`,JSON.stringify(results,null,2));
    console.log(JSON.stringify(results));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
