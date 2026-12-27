import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:8787';
const OUT = 'artifacts/final';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});

const desktop = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  locale: 'zh-CN',
});
for (const [path, name] of [
  ['/', 'desktop-home'],
  ['/p/demo-iphone13', 'desktop-passport'],
]) {
  await desktop.goto(BASE + path, { waitUntil: 'networkidle' });
  await desktop.waitForTimeout(350);
  await desktop.screenshot({ path: `${OUT}/${name}.png` });
}
await desktop.close();

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
});

async function shot(path, name) {
  await mobile.goto(BASE + path, { waitUntil: 'networkidle' });
  await mobile.waitForTimeout(350);
  await mobile.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name, 'ok');
}

await shot('/', 'mobile-home');
await mobile.locator('.why-section').scrollIntoViewIfNeeded();
await mobile.waitForTimeout(200);
await mobile.screenshot({ path: `${OUT}/mobile-home-why.png` });
await shot('/passports', 'mobile-passports');
await shot('/p/demo-iphone13', 'mobile-passport');
await mobile.locator('.mobile-action-bar').getByRole('button', { name: /发起挑战/ }).click();
await mobile.getByRole('dialog').waitFor();
await mobile.waitForTimeout(250);
await mobile.screenshot({ path: `${OUT}/mobile-challenge-sheet.png` });
await mobile.getByRole('dialog').getByRole('button', { name: '关闭' }).click();
await shot('/inspect/p_demo13/report', 'mobile-report');
await shot('/evidence/demo-iphone13', 'mobile-evidence');

const draft = await fetch(`${BASE}/api/passports`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ modelId: 'iphone-13', storage: '128GB', color: '星光色', sellerName: '演示卖家' }),
}).then((r) => r.json());
await shot(`/inspect/${draft.id}/capture`, 'mobile-capture');

console.log('final screenshots done');
await browser.close();
