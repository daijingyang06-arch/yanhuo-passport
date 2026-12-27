import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:8787';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000},locale:'zh-CN'});
for (const [path,name] of [['/','home-hero'],['/p/demo-iphone13','passport-hero'],['/p/demo-14pro','passport-risk-hero'],['/evidence/demo-iphone13','evidence-top']]) {
  await page.goto(BASE+path,{waitUntil:'networkidle'});
  await page.waitForTimeout(400);
  await page.screenshot({path:`artifacts/${name}.png`,fullPage:false});
  console.log('shot',name);
}
await browser.close();
