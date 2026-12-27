import ffmpeg from '@ffmpeg-installer/ffmpeg';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { HttpError } from './httpError';

export const frameInterval = 250;

export async function extractFrames(filename:string, duration:number) {
  if (!Number.isFinite(duration) || duration <= 0 || duration > 30000)
    throw new HttpError(400,'千问抽帧支持每段最长 30 秒的录像');
  const dir = await mkdtemp(path.join(tmpdir(),'yh-frames-'));
  try {
    await promisify(execFile)(ffmpeg.path, [
      '-nostdin','-loglevel','error','-protocol_whitelist','file',
      '-f',filename.endsWith('.webm')?'matroska':'mov','-i',filename,
      '-an','-sn','-vf',"setpts=PTS-STARTPTS,fps=4:start_time=0,scale='min(960,iw)':'min(960,ih)':force_original_aspect_ratio=decrease",
      '-frames:v',String(Math.ceil(duration/frameInterval)),'-q:v','3',path.join(dir,'%04d.jpg')
    ],{timeout:45000,windowsHide:true});
    const names=(await readdir(dir)).sort();
    if(!names.length || names.length*frameInterval < duration-750)
      throw new HttpError(422,'录像解码不完整，请检查原视频并重拍');
    return await Promise.all(names.map(async (name,index)=>({
      ms:index*frameInterval,
      url:'data:image/jpeg;base64,'+await readFile(path.join(dir,name),'base64')
    })));
  } finally {
    await rm(dir,{recursive:true,force:true});
  }
}
