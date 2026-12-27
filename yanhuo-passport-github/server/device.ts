import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { HttpError } from './httpError';

export function batteryStats(soh: string, cycles: string, full: string, design: string) {
  const valid = (v:string, min:number, max:number) =>
    /^\d+$/.test(v.trim()) && +v >= min && +v <= max ? +v : null;
  const a = valid(full, 100000, 30000000);
  const b = valid(design, 100000, 30000000);
  const ratio = a && b ? Math.round(a / b * 100) : 0;
  const direct = valid(soh, 1, 100);
  return { batteryHealth: direct ?? (ratio > 0 && ratio <= 100 ? ratio : null),
    estimated: !direct && ratio > 0 && ratio <= 100, cycles: valid(cycles, 0, 20000) };
}

export function usbDetails(stats:string, display:string, props:string, battery:string) {
  const [product,region,patch,flash,state,verified]=props.trimEnd().split(/\r?\n/);
  const min=Number(stats.match(/Min learned battery capacity:\s*(\d+) mAh/i)?.[1]);
  const max=Number(stats.match(/Max learned battery capacity:\s*(\d+) mAh/i)?.[1]);
  const rates=[...new Set(Array.from(display.matchAll(/fps=(\d+(?:\.\d+)?)/g),m=>Math.round(Number(m[1]))).filter(n=>n>=1&&n<=500))].sort((a,b)=>a-b);
  const locked=flash==='1'? 'locked':flash==='0'?'unlocked':'';
  const boot=state && locked && state!==locked?'读数冲突':(state||locked)==='locked'?'已锁定':(state||locked)==='unlocked'?'已解锁':'未知';
  const charging=Number(battery.match(/^\s*status:\s*(\d+)/im)?.[1]);
  return {product,region,patch,boot,verified,rates,
    range:min>0 && max>=min?[min,max]:null,
    charging:charging===2?'充电中':charging===5?'已充满':charging===3?'放电中':charging===4?'未充电':'未知'};
}

export function parseHardware(df:string,mem:string,battery:string,stats:string) {
  const disk=df.split(/\r?\n/).find(line=>line.includes('/data'))?.trim().split(/\s+/);
  const total=Number(disk?.[1])/1048576;
  const free=Number(disk?.[3])/1048576;
  const ram=Number(mem.match(/MemTotal:\s*(\d+)/)?.[1])/1048576;
  const size=[64,128,256,512,1024].find(n=>total>=n*.65 && total<=n*1.02);
  const memory=[4,6,8,12,16,24].find(n=>ram>=n*.78 && ram<=n);
  const learned=Number(stats.match(/Last learned battery capacity:\s*(\d+)/i)?.[1]);
  const reference=Number(stats.match(/Estimated battery capacity:\s*(\d+)/i)?.[1]);
  const level=Number(battery.match(/^\s*level:\s*(\d+)/m)?.[1]);
  const temperature=Number(battery.match(/^\s*temperature:\s*(-?\d+)/m)?.[1])/10;
  const voltage=Number(battery.match(/^\s*voltage:\s*(\d+)/m)?.[1]);
  return {
    storage:size && memory ? memory+'GB+'+(size===1024?'1TB':size+'GB'):null,
    hardware:{
      ram:ram>0?ram.toFixed(1):null,total:total>0?total.toFixed(1):null,free:free>=0?free.toFixed(1):null,
      learned:learned>0?learned:null,reference:reference>0?reference:null,
      ratio:learned>0 && reference>0 && learned<=reference?Math.round(100*learned/reference):null,
      level:level>=0 && level<=100?level:null,temperature:Number.isFinite(temperature)?temperature:null,
      voltage:voltage>0?voltage:null
    }
  };
}

export async function readUsb() {
  const adb = process.platform === 'win32' ? path.resolve('tools/platform-tools/adb.exe') : 'adb';
  const run = async (...args:string[]) => (await promisify(execFile)(adb, args,
    {windowsHide:true, timeout:8000, maxBuffer:65536})).stdout.trimEnd();
  try {
    const state=await run('-d','get-state').catch((e:Error)=>{
      if(/unauthorized/i.test(e.message)) throw new HttpError(409,'请解锁待验手机，允许这台电脑进行 USB 调试后重试');
      if(/offline/i.test(e.message)) throw new HttpError(409,'设备离线，请重新插拔 USB 并确认授权');
      if(/more than one/i.test(e.message)) throw new HttpError(409,'连接了多台设备，请只保留一台待验手机');
      if(/ENOENT/.test(e.message)) throw new HttpError(503,'电脑缺少 ADB 工具，请检查 tools/platform-tools');
      throw new HttpError(409,'电脑未发现 USB 调试设备。请用数据线连接待验手机，选择文件传输，开启 USB 调试并检查驱动。');
    });
    if(state!=='device') throw new HttpError(409,'待验手机尚未就绪，请解锁并确认 USB 授权');
    const serial = await run('-d','get-serialno');
    if (!serial || serial==='unknown') throw new Error();
    const read = (...args:string[])=>run('-s',serial,'shell',...args).catch(()=>'');
    const field = (key:string)=>read('cat','/sys/class/power_supply/battery/'+key);
    const [model,os,soh,cycles,full,design,code] = await Promise.all([
      read('getprop','ro.product.model'),read('getprop','ro.build.version.release'),
      field('soh'),field('cycle_count'),field('charge_full'),field('charge_full_design'),
      read('getprop','ro.product.marketname')]);
    if (!model) throw new Error();
    const [df,mem,battery,stats,soc,screen,build]=await Promise.all([
      read('df','-k','/data'),read('grep','MemTotal','/proc/meminfo'),read('dumpsys','battery'),
      read("dumpsys batterystats | grep -i 'battery capacity' | head -8"),
      read('getprop','ro.soc.model'),read('wm','size'),read('getprop','ro.build.version.incremental')
    ]);
    const [display,props]=await Promise.all([
      read("dumpsys display | grep 'DisplayDeviceInfo' | head -1 | grep -oE 'fps=[0-9.]+' | sort -u"),
      read('getprop ro.product.device; getprop ro.boot.hwc; getprop ro.build.version.security_patch; getprop ro.boot.flash.locked; getprop ro.boot.vbmeta.device_state; getprop ro.boot.verifiedbootstate')
    ]);
    const info=parseHardware(df,mem,battery,stats);
    return { model: code || model, storage:info.storage,
      hardware:{...info.hardware,...usbDetails(stats,display,props,battery),soc,screen:screen.match(/Physical size: *([0-9]+x[0-9]+)/)?.[1],build},
      os:os?'Android '+os:null, ...batteryStats(soh,cycles || battery.match(/^\s*cycle[ _]count:\s*(\d+)/im)?.[1] || '',full,design) };
  } catch(e) { if(e instanceof HttpError) throw e; throw new HttpError(409,'请用 USB 只连接一台 Android 手机，开启 USB 调试并在手机上授权电脑。'); }
}
