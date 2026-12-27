import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8787';
const OUT = 'artifacts';
fs.mkdirSync(OUT, { recursive: true });

const executablePath =
  process.env.CHROME_PATH ??
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find((candidate) => fs.existsSync(candidate));

if (!executablePath) {
  throw new Error('找不到 Chrome 或 Edge。请通过 CHROME_PATH 指定浏览器可执行文件。');
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1050 },
  permissions: ['camera'],
  locale: 'zh-CN',
});
const page = await context.newPage();
page.setDefaultTimeout(45000);
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') {
    errors.push(`console: ${message.text()}`);
    console.log(`[browser console] ${message.text()}`);
  }
});
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
page.on('requestfailed', (request) => {
  // Navigating away while a <video> is still loading is expected in this flow.
  if (request.failure()?.errorText === 'net::ERR_ABORTED') return;
  errors.push(`requestfailed: ${request.url()} ${request.failure()?.errorText}`);
});

async function shot(name, fullPage = true) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  console.log(`shot ${name} ${page.url()}`);
}

async function recordClip(duration, selector = '') {
  const scope = selector ? page.locator(selector) : page;
  await scope.getByRole('button', { name: '开启摄像头' }).first().click();
  try {
    await scope.getByRole('button', { name: new RegExp(`开始录制 ${duration} 秒`) }).first().waitFor();
  } catch (error) {
    const recorderText = await page.locator('.recorder').first().innerText().catch(() => 'no recorder');
    console.log(`\n[camera debug] ${selector}\n${recorderText.slice(0, 1200)}`);
    await page.screenshot({ path: `${OUT}/camera-failure.png`, fullPage: true }).catch(() => undefined);
    throw error;
  }
  await scope.getByRole('button', { name: new RegExp(`开始录制 ${duration} 秒`) }).first().click();
}

// 1. Create a passport through the UI.
await page.goto(`${BASE}/new`, { waitUntil: 'networkidle' });
await page.locator('input[placeholder="例如：小林"]').fill('E2E 卖家');
await page.getByRole('button', { name: /开始拍摄/ }).click();
await page.waitForURL(/\/inspect\/.+\/capture$/);
const passportId = page.url().split('/inspect/')[1].split('/')[0];
console.log('passport', passportId);
await page.locator('.capture-stage h2').waitFor();
await shot('flow-01-capture-idle');

// 2. Record all seven guided clips.
const stepLabels = ['正面屏幕', '背面与镜头', '左侧边框', '右侧边框', '底部接口', '序列号 / IMEI', '配件全家福'];
// The fake-media test device can take a beat to release between steps.

for (const label of stepLabels) {
  await page.locator('.capture-stage h2').filter({ hasText: label }).waitFor();
  await page.waitForTimeout(450);
  await recordClip(5, '.capture-stage');
  await page.getByText(`已保存「${label}」`).waitFor({ timeout: 30000 });
  console.log('captured', label);
  if (label !== stepLabels[stepLabels.length - 1]) {
    const next = stepLabels[stepLabels.indexOf(label) + 1];
    await page.locator('.capture-stage h2').filter({ hasText: next }).waitFor();
  }
}
await page.locator('.capture-complete-banner').waitFor();
await shot('flow-02-capture-complete');

// 3. Checklist.
await page.locator('.capture-complete-banner .btn').click();
await page.waitForURL(/\/checklist$/);
await page.locator('.test-row').first().waitFor();
const passButtons = page.locator('.test-row .segmented-pass');
for (let i = 0; i < (await passButtons.count()); i += 1) {
  await passButtons.nth(i).click();
}
await page.locator('input[aria-label="电池健康最大容量"]').fill('88');
for (const accessory of ['原装包装盒', '充电线', '充电头', '卡针', '手机壳']) {
  await page.locator('.accessory-item').filter({ hasText: accessory }).click();
}
await page.locator('textarea[placeholder^="例如：自用备用机"]').fill('自用备用机，屏幕右下角有一道细划痕，功能正常。');
await shot('flow-03-checklist');
await page.getByRole('button', { name: /保存并生成报告/ }).click();
await page.waitForURL(/\/report$/);

// 4. Report: wait for the automatic analysis, add a seller note, then publish.
await page.getByText('当前为证据记录模式：未生成 AI 外观结论').waitFor({ timeout: 30000 });
await page.getByRole('button', { name: '补充卖家自述瑕疵' }).click();
await page.locator('.finding-form input[placeholder="例如：屏幕右下角"]').fill('屏幕右下角');
await page
  .locator('.finding-form textarea')
  .fill('屏幕右下角有一条约 4mm 的细划痕，侧光下可见。');
await page.getByRole('button', { name: /加入报告/ }).click();
await page.getByText('屏幕右下角有一条约 4mm 的细划痕，侧光下可见。').waitFor();
await shot('flow-04-report-draft');

await page.getByRole('button', { name: '发布护照' }).click();
await page.getByRole('dialog').getByRole('button', { name: /确认发布/ }).click();
await page.waitForURL(/\/p\/.+\?published=1$/);
const slug = page.url().split('/p/')[1].split('?')[0];
console.log('published', slug);
await page.locator('.passport-hero').waitFor();
await shot('flow-05-public-passport');

// 5. Live challenge.
await page.getByRole('button', { name: /发起付款前挑战/ }).first().click();
await page.getByRole('dialog').getByRole('button', { name: /生成挑战链接/ }).click();
await page.waitForURL(/\/challenge\/c_/);
const challengeId = page.url().split('/challenge/')[1];
console.log('challenge', challengeId);
await page.locator('.recorder').waitFor();
await shot('flow-06-challenge-pending');
await recordClip(10, '.challenge-record-panel');
await page.getByRole('button', { name: '提交核验结果' }).waitFor({ timeout: 30000 });
await page.locator('.review-option.review-match').click();
await page.locator('.challenge-review textarea').fill('E2E：序列号与外观一致。');
await shot('flow-07-challenge-review');
await page.getByRole('button', { name: '提交核验结果' }).click();
await page.locator('.review-result-banner').waitFor();
await shot('flow-08-challenge-reviewed');

// 6. Seal, packing video, buyer unboxing.
await page.goto(`${BASE}/unbox/${slug}`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: '生成编号' }).click();
await page.getByRole('button', { name: /登记封条编号/ }).click();
await page.locator('.seal-registered').waitFor();
await recordClip(5, '.seal-video-record');
await page.locator('.seal-video-preview').waitFor({ timeout: 30000 });
await page.locator('.unbox-buyer-panel .recorder').waitFor({ timeout: 30000 });
await recordClip(8, '.unbox-buyer-panel');
await page.getByText('开箱视频已录制').waitFor({ timeout: 30000 });
await page.locator('.unbox-match').nth(0).locator('.unbox-match-option.review-match').click();
await page.locator('.unbox-match').nth(1).locator('.unbox-match-option.review-match').click();
await page.locator('.unbox-recorded textarea').fill('E2E：封条完整，序列号与外观一致。');
await shot('flow-09-unbox-review');
await page.getByRole('button', { name: '提交开箱核验' }).click();
await page.getByText('开箱核验已提交', { exact: true }).waitFor({ timeout: 30000 });
await shot('flow-10-unbox-done');

await page.getByRole('link', { name: /打开证据包/ }).click();
await page.waitForURL(/\/evidence\//);
await page.locator('.evidence-sheet').waitFor();
await shot('flow-11-evidence');

// 7. Verify the final API state.
const detail = await fetch(`${BASE}/api/public/passports/${slug}`).then((response) => response.json());
const challenge = await fetch(`${BASE}/api/challenges/${challengeId}`).then((response) => response.json());
const result = {
  status: detail.status,
  captures: detail.captures.length,
  analysisMode: detail.analysisMode,
  findings: detail.findings.map((finding) => ({ source: finding.source, severity: finding.severity, description: finding.description })),
  condition: { grade: detail.conditionGrade, score: detail.conditionScore },
  price: detail.price ? { low: detail.price.low, high: detail.price.high, sampleCount: detail.price.sampleCount } : null,
  challenge: { status: challenge.status, result: challenge.result },
  seal: { id: detail.seal.sealId, hasVideo: Boolean(detail.seal.videoPath) },
  unboxing: detail.unboxing ? { serial: detail.unboxing.serialMatch, appearance: detail.unboxing.appearanceMatch, hasVideo: Boolean(detail.unboxing.videoPath) } : null,
  totalSteps: detail.totalSteps,
};
console.log(JSON.stringify(result, null, 2));
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'No browser errors.');
await browser.close();
