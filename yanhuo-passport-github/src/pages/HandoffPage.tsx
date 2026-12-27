import {useEffect,useState} from 'react';
import {Link,Navigate,useParams} from 'react-router-dom';
import {QRCodeSVG} from 'qrcode.react';
import {getPassport,request} from '../api';
import type {PassportDetail} from '../../shared/types';
import {useCatalog} from '../CatalogContext';

export function HandoffPage(){
  const {id}=useParams();
  const catalog=useCatalog();
  const [draft,setDraft]=useState<PassportDetail>();
  const [origin,setOrigin]=useState('');
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const [target,setTarget]=useState<'capture'|'checklist'>(location.hash==='#tests'?'checklist':'capture');
  useEffect(()=>{
    let live=true,timer=0;
    async function sync(){
      try{
        const data=await getPassport(id!);
        if(live){setDraft(data);setError('')}
      }catch{if(live)setError('暂时无法同步，请检查电脑服务和网络。将自动重试。')}
      if(live)timer=window.setTimeout(sync,3500);
    }
    void sync();
    const discover=()=>request<{origin:string}>('/api/phone-origin').then(x=>{if(live)setOrigin(x.origin)}).catch(()=>{if(live)setOrigin('')});
    void discover();
    const poll=window.setInterval(discover,15000);
    return ()=>{live=false;clearTimeout(timer);clearInterval(poll)};
  },[id]);
  if(draft?.status==='published')return <Navigate replace to={'/inspect/'+id+'/report'}/>;
  const base='/inspect/'+id+'/';
  const url=origin+base+target;
  const count=draft?.captures.length??0;
  const done=count===catalog.captureSteps.length;
  return <main className="handoff">
    <Link className="back-link" to="/passports">← 我的护照</Link>
    {error&&<p role="alert">{error}</p>}
    {draft&&<section className="form-section assist">
      <small>{draft.modelName} · {draft.storage} · 草稿 {draft.id.slice(-6)}</small>
      <h1>{target==='capture'?'换一台手机拍摄':'用待验手机自测'}</h1>
      <p>{target==='capture'?'用另一台手机的浏览器扫码，拍摄这台待验手机。这里会同步进度，无需重新读取 USB。':'用待验手机扫码，测试它自己的屏幕、触控、摄像头和声音。请只在一台设备上填写和保存。'}</p>
      {origin?<div className="handoff-code">
        <QRCodeSVG value={url} size={204} marginSize={4} level="M" title="同一份草稿的接力链接"/>
        <small>同一 Wi-Fi · 首次使用请先信任电脑证书，再输入电脑配对码。请勿分享给买家。</small>
        <button className="btn btn-secondary btn-sm" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(url);setStatus('已复制接力链接')}catch{setStatus(url)}}}>复制接力链接</button>
        <small role="status">{status}</small>
      </div>:<p>正在检查手机网关。若二维码未出现，请确认电脑 Wi-Fi 网关已启动。</p>}
      <strong aria-live="polite">{done?'拍摄已完成':'拍摄进度'} · {count}/{catalog.captureSteps.length}</strong>
      <div>{catalog.captureSteps.map(s=><small key={s.key}>{draft.captures.some(c=>c.stepKey===s.key)?'✓':'○'} {s.shortLabel}</small>)}</div>
      {done&&<Link className="btn btn-primary" to={base+'checklist'}>这台是待验手机，开始自测</Link>}
      {done&&<button type="button" className="btn btn-secondary" onClick={()=>{setStatus('');setTarget(target==='capture'?'checklist':'capture')}}>{target==='capture'?'显示待验手机自测二维码':'换回拍摄二维码'}</button>}
      <Link className="btn btn-secondary" to={base+'capture'}>{done?'查看或重拍':'改用本机拍摄'}</Link>
    </section>}
  </main>
}
