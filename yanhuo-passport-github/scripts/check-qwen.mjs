import {chromium} from 'playwright-core';
import 'dotenv/config';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {extractFrames} from '../server/frames';
import {visionJson} from '../server/analyzer';
const browser=await chromium.launch({channel:'msedge',headless:true});
const dir=await mkdtemp(join(tmpdir(),'yh-test-'));
try {
for(const format of ['webm','mp4']){
 const page=await browser.newPage();
 const video=await page.evaluate(async(format)=>{
 const c=document.createElement('canvas');c.width=320;c.height=240;
 const ctx=c.getContext('2d');
 const recorder=new MediaRecorder(c.captureStream(10),{mimeType:'video/'+format});
 const output=new Promise(resolve=>recorder.ondataavailable=async e=>{
 const reader=new FileReader(); reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(e.data);
 });
 recorder.start();
 for(let i=0;i<32;i++){ctx.fillStyle=i<16?'red':'blue';ctx.fillRect(0,0,320,240);await new Promise(r=>setTimeout(r,100))}
 recorder.stop();return output;
 },format);
 const filename=join(dir,'test.'+format);
 await writeFile(filename,Buffer.from(video,'base64'));
 const frames=await extractFrames(filename,3200);
 console.log(format,frames.length,frames.at(-1).ms);
 if(frames.length<12) throw Error('missing frames');
 if(format==='mp4' && process.argv.includes('--live')){
   const result=await visionJson([...frames.map(f=>({type:'image_url',image_url:{url:f.url}})),{type:'text',text:'返回JSON，first和last分别是首尾画面颜色英文小写'}]);
   if(result.first!=='red'||result.last!=='blue') throw Error('color mismatch');
   console.log('video colors verified');
 }
}
} finally {await browser.close();await rm(dir,{recursive:true,force:true})}
