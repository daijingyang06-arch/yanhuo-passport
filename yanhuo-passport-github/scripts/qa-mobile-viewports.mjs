import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:8787';
const OUT = 'artifacts/mobile-viewports';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
});
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));

async function view(path, name) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name, 'width', await page.evaluate(() => window.innerWidth));
}

await view('/', 'home-top');
await page.locator('.why-section').scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/home-why.png` });

await view('/new', 'new-top');
await view('/p/demo-iphone13', 'passport-top');
await page.locator('.mobile-passport-quick').scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/passport-mid.png` });
await page.locator('.mobile-action-bar').getByRole('button', { name: /发起挑战/ }).click();
await page.getByRole('dialog').waitFor();
await page.waitForTimeout(250);
await page.screenshot({ path: `${OUT}/passport-challenge-sheet.png` });
await page.getByRole('dialog').getByRole('button', { name: '关闭' }).click();

await view('/inspect/p_demo13/report', 'report-top');
await page.locator('.report-page .evidence-grid').scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/report-evidence.png` });

const challenge = await fetch(`${BASE}/api/public/passports/demo-iphone13/challenges`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ items: ['serial', 'screen', 'lens'] }),
}).then((r) => r.json());
await view(`/challenge/${challenge.id}`, 'challenge-top');
await view('/unbox/demo-iphone13', 'unbox-top');
await view('/evidence/demo-iphone13', 'evidence-top');

console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'No browser errors.');
await browser.close();
