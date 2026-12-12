const { chromium } = require('./ai-v4-tools/node_modules/playwright');
const fs = require('fs');
const assert = require('assert/strict');
const out = 'digitalbanking-docs/docs-frontend/evidence/FE-03-02-RECEIPT-UI/2026-12-12-f9e549f7';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const results = [];
  try {
    for (const width of [1440, 768, 360]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('http://127.0.0.1:5198/customer/transfers/new?uiuxPreview=v1');
      await page.getByLabel('Số tài khoản người nhận', { exact: true }).waitFor();
      await page.evaluate(async () => {
        const { worker } = await import('/src/mocks/browser.ts');
        const { http, HttpResponse } = await import('/node_modules/.vite/deps/msw.js');
        const { accounts, fixtureTime } = await import('/src/mocks/fixtures.ts');
        worker.use(http.post('*/api/v1/transfers', async ({ request }) => {
          const body = await request.json();
          return HttpResponse.json({
            reference: 'TXN20261212ABCDEFGH', status: 'COMPLETED', amount: body.amount,
            currency: 'VND', sourceAccount: accounts.items[0],
            destinationAccount: { accountId: '2', accountNumberMasked: '**** **** 0012', accountNumberLast4: '0012' },
            correlationId: 'fixture-only', createdAt: fixtureTime, completedAt: fixtureTime,
          }, { status: 201 });
        }));
      });
      await page.locator('#transfer-source').click();
      await page.locator('.ant-select-item-option').first().click();
      await page.getByLabel('Số tài khoản người nhận', { exact: true }).fill('000000000012');
      await page.getByLabel('Số tiền (VND)', { exact: true }).fill('25000000');
      await page.locator('.ant-select-dropdown:visible').waitFor({ state: 'hidden' });
      await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
      const review = page.locator('[data-transfer-step="review"]');
      await review.getByRole('heading', { name: 'Xem lại giao dịch' }).waitFor();
      await review.getByText('25.000.000 ₫', { exact: true }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.screenshot({ path: `${out}/review-${width}.png`, fullPage: true, animations: 'disabled' });
      await page.getByRole('button', { name: 'Xác nhận chuyển tiền', exact: true }).click();
      const result = page.locator('[data-transfer-step="result"]');
      await result.getByRole('heading', { name: 'Chuyển tiền thành công' }).waitFor();
      assert.equal(await result.getByText('Trạng thái', { exact: true }).count(), 0);
      await result.getByText('Thời gian hoàn thành giao dịch', { exact: true }).waitFor();
      const next = page.getByRole('button', { name: 'Thực hiện giao dịch khác', exact: true });
      assert.equal(await next.locator('svg').count(), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.screenshot({ path: `${out}/success-${width}.png`, fullPage: true, animations: 'disabled' });
      await next.click();
      await page.getByLabel('Số tài khoản người nhận', { exact: true }).waitFor();
      assert.deepEqual(errors, []);
      results.push({ width, status: 'PASS', checks: ['review exact amount and verified recipient', 'success no status row', 'completion time label', 'return icon and reset', 'no horizontal overflow/pageerror'] });
      await context.close();
    }
    fs.writeFileSync(`${out}/browser-result.json`, JSON.stringify({ date: new Date().toISOString(), mode: 'MSW synthetic, no real backend', results }, null, 2));
    console.log('PASS review/success/reset at 1440/768/360');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
