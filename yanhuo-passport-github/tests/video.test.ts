import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CAPTURE_STEPS} from '../server/catalog';

test('视频验机仅上传五段外观、保存时间点、清理文件并拒绝错误时间',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'yh-video-'));
  process.env.DATA_DIR=dir;
  process.env.VISION_MODEL='';
  process.env.OPENAI_API_KEY='mock';
  const {deepAnalyze}=await import('../server/video');
  const store=await import('../server/store');
  const p=store.createPassport({modelId:'iphone-13',storage:'128GB',sellerName:'test'});
  mkdirSync(join(dir,'uploads',p.id),{recursive:true});
  for(const {key} of CAPTURE_STEPS){
    writeFileSync(join(dir,'uploads',p.id,key+'.mp4'),'test');
    store.saveCapture(p.id,{stepKey:key,clipPath:'/uploads/'+p.id+'/'+key+'.mp4',posterPath:null,durationMs:5000,evidenceKind:'video',nonce:p.captureNonce!,quality:null,hash:null,source:'camera'});
  }
  let deleted=0,timeSeconds=1.5;
  const names:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    if(init.method==='DELETE'){deleted++;return Response.json({deleted:true});}
    if(url.endsWith('/files')){
      names.push(((init.body as FormData).get('file') as File).name);
      return Response.json({id:'file-test'});
    }
    const body=JSON.parse(String(init.body));
    assert.equal(body.model,'gpt-6.3-astra');
    assert.equal(body.input[0].content[0].file_id,'file-test');
    const text=JSON.stringify({findings:[{timeSeconds,kind:'scratch',severity:'minor',description:'疑似划痕',location:'上沿'}]});
    return Response.json({status:'completed',output:[
      {type:'video_read_call_output',output:{frames:[{timestamp_seconds:1.5}]}},
      {type:'message',content:[{type:'output_text',text}]}
    ]});
  });
  const result=await deepAnalyze(p.id);
  assert.equal(deleted,5);
  assert.deepEqual(names.sort(),['back.mp4','bottom.mp4','front.mp4','left.mp4','right.mp4']);
  assert.equal(result.findings.length,5);
  assert.ok(result.findings.every(f=>f.evidenceTimeMs===1500 && f.evidencePath?.endsWith(f.stepKey+'.mp4')));
  timeSeconds=12;
  await assert.rejects(deepAnalyze(p.id),/时间/);
  assert.equal(deleted,6);
  assert.deepEqual(store.getPassportDetail(p.id,false)?.findings,result.findings);
});

test('千问只收图片，第 6 帧回看 1.25 秒，拒绝越界帧',async t=>{
  const {execFileSync}=await import('node:child_process');
  const ffmpeg=(await import('@ffmpeg-installer/ffmpeg')).default;
  const {qwenClip}=await import('../server/video');
  const filename=join(mkdtempSync(join(tmpdir(),'yh-frame-')),'test.mp4');
  execFileSync(ffmpeg.path,['-loglevel','error','-f','lavfi','-i','color=c=blue:s=320x240:r=20:d=3','-c:v','mpeg4',filename],{windowsHide:true});
  const c={stepKey:'front',clipPath:'/uploads/test/test.mp4'} as import('../shared/types').Capture;
  process.env.VISION_API_KEY='mock';
  let frame=6;
  t.mock.method(globalThis,'fetch',async(_url:string,init:RequestInit)=>{
    const parts=JSON.parse(String(init.body)).messages[1].content;
    assert.equal(parts.filter((p:{type:string})=>p.type==='image_url').length,12);
    assert.ok(!JSON.stringify(parts).includes('video_url'));
    return Response.json({choices:[{message:{content:JSON.stringify({content:'ok',findings:[{frame,support:[2],location:'上沿',description:'疑似划痕',kind:'scratch',severity:'minor'}]})}}]});
  });
  const [finding]=await qwenClip(c,filename,3000);
  assert.equal(finding.evidenceTimeMs,1250);
  assert.equal(finding.evidencePath,c.clipPath);
  frame=13;
  await assert.rejects(qwenClip(c,filename,3000),/帧编号/);
});
