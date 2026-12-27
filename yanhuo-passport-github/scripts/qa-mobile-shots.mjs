import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:8787';
const OUT = 'artifacts/mobile-after';
fs.mkdirSync(OUT, { recursive: true });

const draft = await fetch(`${BASE}/api/passports`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ modelId: 'iphone-13', storage: '128GB', color: '星光色', sellerName: '手机预览' }),
}).then((r) => r.json());
const challenge = await fetch(`${BASE}/api/public/passports/demo-iphone13/challenges`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ items: ['serial', 'screen', 'lens'] }),
}).then((r) => r.json());

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('pageerror', (error) => errors.push(error.message));

const pages = [
  ['/', 'home'],
  ['/passports', 'passports'],
  ['/new', 'new'],
  [`/inspect/${draft.id}/capture`, 'capture'],
  [`/inspect/${draft.id}/checklist`, 'checklist'],
  ['/inspect/p_demo13/report', 'report'],
  ['/p/demo-iphone13', 'passport'],
  [`/challenge/${challenge.id}`, 'challenge'],
  ['/unbox/demo-iphone13', 'unbox'],
  ['/evidence/demo-iphone13', 'evidence'],
];

for (const [path, name] of pages) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  console.log(name.padEnd(10), 'width', width);
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'No browser errors.');
await browser.close();
