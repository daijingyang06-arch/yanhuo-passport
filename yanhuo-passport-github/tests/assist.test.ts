import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { batteryStats } from '../server/device';
import { CAPTURE_STEPS } from '../server/catalog';

test('电池缺失不填零，区分直接读取和容量估算',()=>{
  assert.equal(batteryStats('','-1','','').batteryHealth,null);
  assert.deepEqual(batteryStats('','236','4100000','5000000'),{batteryHealth:82,estimated:true,cycles:236});
  assert.deepEqual(batteryStats('91','0','',''),{batteryHealth:91,estimated:false,cycles:0});
});

test('复核保留原判并重算价格，重拍清除旧结论，发布锁定',async()=>{
  process.env.DATA_DIR=mkdtempSync(join(tmpdir(),'yh-check-'));
  const store=await import('../server/store');
  const {checkedObservation}=await import('../server/analyzer');
  const f={severity:'minor' as const,description:'划痕'};
  assert.equal(checkedObservation(f,[1,1,20],6).severity,'info');
  assert.equal(checkedObservation({...f,description:'划痕约2mm'},[1,2],6).severity,'info');
  assert.equal(checkedObservation(f,[1,2],6).severity,'minor');
  const p=store.createPassport({modelId:'iphone-13',storage:'128GB',sellerName:'test',initial:{batteryHealth:88,cycles:300,batterySource:'OCR'}});
  assert.equal(p.checks.cycles,300);
  assert.equal(p.checks.batteryHealth,88);
  const capture=(stepKey:typeof CAPTURE_STEPS[number]['key'])=>store.saveCapture(p.id,{stepKey,clipPath:null,posterPath:'/test.jpg',durationMs:null,evidenceKind:'image',nonce:p.captureNonce!,quality:null,hash:null,source:'camera'});
  CAPTURE_STEPS.forEach(s=>capture(s.key));
  const ai=()=>store.applyAnalysis(p.id,'vision','test',[{stepKey:'front',kind:'crack',severity:'major',description:'疑似裂纹',location:'屏幕'}]);
  const a=ai();
  assert.throws(()=>store.reviewAI(p.id,a.findings[0].id,'info',''));
  const b=store.reviewAI(p.id,a.findings[0].id,'info','保护膜');
  assert.match(b.findings[0].description,/疑似裂纹/);
  assert.ok(b.price!.mid===a.price!.mid);
  assert.equal(capture('front').analysisMode,'pending');
  assert.throws(()=>store.publishPassport(p.id));
  const c=ai();
  store.publishPassport(p.id);
  assert.throws(()=>store.reviewAI(p.id,c.findings[0].id,'major',''));
});

test('小米 USB 数据推算版本并区分学习容量和电量', async()=>{
  const {parseHardware}=await import('../server/device');
  const x=parseHardware('/dev/block/dm-61 986452972 458921756 527400144 47% /data/user/0','MemTotal: 15524332 kB','  level: 54\n  temperature: 347','Estimated battery capacity: 4610 mAh\nLast learned battery capacity: 3354 mAh');
  assert.equal(x.storage,'16GB+1TB');
  assert.equal(x.hardware.ratio,73);
  assert.equal(x.hardware.temperature,34.7);
  assert.equal(parseHardware('','','','').storage,null);
});

test('USB 区分显示模式、锁定状态与单一学习容量',async()=>{
  const {usbDetails}=await import('../server/device');
  const x=usbDetails('Min learned battery capacity: 3354 mAh\nMax learned battery capacity: 3354 mAh','fps=120.00001 fps=60.0 fps=120','houji\nCN\n2026-08-01\n1\nlocked\ngreen','status: 2');
  assert.deepEqual(x.rates,[60,120]);
  assert.equal(x.boot,'已锁定');
  assert.deepEqual(x.range,[3354,3354]);
  assert.equal(usbDetails('','','\n\n\n0\nlocked','').boot,'读数冲突');
  assert.equal(usbDetails('','','','').boot,'未知');
});
