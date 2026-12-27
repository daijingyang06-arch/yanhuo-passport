import {chromium} from 'playwright-core';
const b=await chromium.launch({channel:'msedge',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--mute-audio']});
try{
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true});
p.setDefaultTimeout(11000);
await p.route('**/*',r=>r.request().method()==='GET'?r.continue():r.abort());
if(!process.argv[2]?.match(/^p_[a-z0-9]+$/i))throw Error('需要提供测试草稿 ID');
await p.goto('http://127.0.0.1:8787/inspect/'+process.argv[2]+'/checklist');
const click=s=>p.getByText(s,{exact:true}).first().click();
await click('纯色坏点');
for(let i=0;i<6;i++)await p.getByLabel('下一种颜色').click();
await p.locator('dialog button, .lab-layer button').filter({hasText:'正常'}).first().click();
await click('触控网格');
await p.locator('.lab-grid').evaluate(g=>{for(const c of g.children){const r=c.getBoundingClientRect();g.dispatchEvent(new PointerEvent('pointerdown',{buttons:1,bubbles:true,clientX:r.left+4,clientY:r.top+4}))}});
await p.getByText(/96\/96/).waitFor();await click('结束');console.log('screen touch ok');
await click('前置相机'); await p.locator('.lab-layer video').waitFor();await p.waitForFunction(()=>document.querySelector('.lab-layer video')?.videoWidth>0);console.log('camera preview ok');await click('结束');
await click('录音与回放');await p.locator('.lab-layer audio').evaluate(a=>{a.muted=true;return a.play()});await p.getByText(/录音是否清晰/).waitFor();await click('结束');console.log('mic playback ok');
await p.getByLabel('选择小米诊断日志').setInputFiles({name:'bugreport.txt',mimeType:'text/plain',buffer:Buffer.from('cycle_count=432')});
await p.getByText(/采用 432 次/).waitFor();console.log('log ok');
}finally{await b.close()}
