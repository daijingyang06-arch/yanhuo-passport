import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ZipWriter,BlobWriter,TextReader} from '@zip.js/zip.js';
import {parseBatteryFile,batteryReader} from '../src/batteryLog';
import {normalizeChecks} from '../server/scoring';

test('仅解析 ZIP 主日志，分辨循环、满充与学习容量',async()=>{
 const zip=new ZipWriter(new BlobWriter(),{useWebWorkers:false});
 await zip.add('other.txt',new TextReader('cycle_count: 10'));
 await zip.add('dir/bugreport-phone.txt',new TextReader('batteryCycleCount: 486\nLast learned battery capacity: 3354 mAh\nEstimated battery capacity: 4610 mAh\ncharge_full=3398000'));
 const x=await parseBatteryFile(new File([await zip.close()],'sample.zip'));
 assert.deepEqual(x,{cycles:486,learned:3354,design:4610,full:3398,conflict:false});
});
test('跨块、冲突、无数据处理',()=>{
 const r=batteryReader();r.push('MF_');r.push('02: 123\ncycle_count=456');
 assert.equal(r.finish().conflict,true);
 assert.equal(batteryReader().finish().cycles,null);
});
test('仅保存用户确认的公开说明和次数',()=>{
 const c=normalizeChecks({repairSource:'卖家核对售后工单',repairNote:'换电池',cycles:301,cycleFromLog:true,receipt:'private'});
 assert.equal(c.repairNote,'换电池');assert.equal(c.cycleFromLog,true);assert.ok(!('receipt' in c));
 assert.equal(normalizeChecks({repairSource:'官方认证',repairNote:'未维修'}).repairSource,undefined);
});
