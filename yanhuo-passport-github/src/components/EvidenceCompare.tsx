import { useState } from 'react';
import { request } from '../api';

const verdicts = { consistent:'可见特征一致', different:'发现可见差异', unclear:'画面不足，无法判断' };
export function EvidenceCompare({kind,id,compareSeal=false,compareUnbox=false}:{kind:'challenge'|'delivery';id:string;compareSeal?:boolean;compareUnbox?:boolean}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [results,setResults]=useState<Partial<Record<'seal'|'unbox'|'challenge',{verdict:keyof typeof verdicts;note:string;evidence:string[]}>>>({});
  async function run(stage:'seal'|'unbox'|'challenge'){
    if(!window.confirm('将外观和相关录像的抽帧发送给视觉模型，可能产生费用。请确认画面适合发送。'))return;
    setBusy(true);setError('');
    try {
      const result=await request<{verdict:keyof typeof verdicts;note:string;evidence:string[]}>('/api/evidence-comparison',{
        method:'POST',body:JSON.stringify({kind,id,stage,confirmUpload:true})
      });
      setResults(prev=>({...prev,[stage]:result}));
    } catch(e){setError(e instanceof Error?e.message:'对照失败')}
    finally{setBusy(false)}
  }
  return <section className="form-section assist">
    <strong>AI 视频对照</strong>
    <small>辅助核对可见特征。序列号和手机身份仍需人工确认。</small>
    {kind==='delivery'&&compareSeal&&<button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>void run('seal')}>对照封箱与原验机</button>}
    {(kind==='challenge'||compareUnbox)&&<button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>void run(kind==='challenge'?'challenge':'unbox')}>{kind==='challenge'?'对照挑战与原验机':'对照开箱与封箱'}</button>}
    {busy&&<small role="status">正在抽帧并对照…</small>}
    {error&&<small role="alert">{error}</small>}
    {Object.entries(results).map(([stage,r])=><div key={stage}><strong>{stage==='seal'?'封箱':stage==='unbox'?'开箱':'挑战'} · {verdicts[r.verdict]}</strong><p>{r.note}</p><small>{r.evidence.join('、')}</small></div>)}
  </section>;
}
