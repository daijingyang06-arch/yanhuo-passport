import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:8787';
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  permissions: ['camera'],
  locale: 'zh-CN',
});
const page = await context.newPage();
page.setDefaultTimeout(45000);
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('pageerror', (error) => errors.push(error.message));

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
assert(await page.locator('.mobile-tabbar').isVisible(), 'home mobile tabbar visible');
assert((await page.evaluate(() => document.documentElement.scrollWidth)) === 390, 'home no horizontal overflow');

await page.locator('.mobile-tabbar-item').filter({ hasText: '验货' }).click();
await page.waitForURL(/\/new$/);
await page.locator('input[placeholder="例如：小林"]').fill('手机端测试');
assert((await page.locator('.mobile-tabbar').count()) === 0, 'tabbar is hidden in focused flow');
assert(await page.locator('.mobile-action-bar').isVisible(), 'new page mobile CTA visible');
await page.locator('.mobile-action-bar').getByRole('button', { name: /开始拍摄/ }).click();
await page.waitForURL(/\/inspect\/.+\/capture$/);
console.log('new -> capture via mobile CTA ok');

await page.locator('.capture-stage h2').waitFor();
assert(await page.locator('.mobile-guide-card').isVisible(), 'mobile capture guide visible');
assert((await page.locator('.site-header').count()) === 0 || !(await page.locator('.site-header').isVisible()), 'site header hidden in capture');
await page.locator('.capture-stage').getByRole('button', { name: '开启摄像头' }).click();
await page.locator('.capture-stage').getByRole('button', { name: /开始录制 5 秒/ }).waitFor();
await page.locator('.capture-stage').getByRole('button', { name: /开始录制 5 秒/ }).click();
await page.getByText('已保存「正面屏幕」').waitFor({ timeout: 30000 });
console.log('mobile camera capture ok');

const passport = await page.goto(`${BASE}/p/demo-iphone13`, { waitUntil: 'networkidle' });
assert(passport.ok(), 'public passport loads');
assert((await page.locator('.mobile-tabbar').count()) === 0, 'tabbar hidden on public passport');
assert(await page.locator('.mobile-action-bar').isVisible(), 'passport sticky CTA visible');
await page.locator('.mobile-action-bar').getByRole('button', { name: /发起挑战/ }).click();
await page.getByRole('dialog').waitFor();
assert(await page.getByRole('dialog').isVisible(), 'challenge opens as bottom sheet');
await page.getByRole('dialog').getByRole('button', { name: '关闭' }).click();
console.log('passport sticky CTA and bottom sheet ok');

console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'No browser errors.');
await browser.close();
