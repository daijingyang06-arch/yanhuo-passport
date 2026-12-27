import { useState } from 'react';
import type { Scan, Finding, PassportDetail, Severity } from '../../shared/types';
import { request } from '../api';

async function jpeg(file:File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  const image = canvas.toDataURL('image/jpeg',0.82);
  if (image.length > 2000000) throw Error('图片过大，请裁剪后重试');
  return image;
}

export function DeviceScan({apply}:{apply:(s:Scan,source:string)=>string}) {
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [scan,setScan]=useState<Scan>();
  const [source,setSource]=useState('');
  async function load(file?:File) {
    setBusy(true);
    setMessage('');
    setScan(undefined);
    try {
      const result=await request<Scan>(file?'/api/scan/ocr':'/api/scan/usb',{
        method:'POST',body:JSON.stringify(file?{image:await jpeg(file)}:{})
      });
      if (!result.model && !result.storage && result.batteryHealth==null && result.cycles==null && !result.os)
        throw Error('未识别到设备字段，请重拍关于本机或电池健康页');
      setSource(file?'OCR':result.estimated?'USB 容量比估算':'USB');
      setScan(result);
    } catch(e) {setMessage(e instanceof Error?e.message:'读取失败');}
    finally {setBusy(false);}
  }
  const h=scan?.hardware;
  return <section className="form-section assist">
    <strong>辅助录入 · 可选</strong>
    <small>USB 读取需要用数据线将待验安卓手机连接电脑，开启 USB 调试并授权。当前页面可继续使用 Wi-Fi。检测完成后可关闭调试。</small>
    <small>拍摄「关于本机」或「电池健康」页。请先遮住账号、序列号和 IMEI，所选照片将发送到配置的视觉服务，仅用于填表。</small>
    <div>
      <label className="btn btn-secondary btn-sm">拍照识别<input hidden type="file" accept="image/*" capture="environment" disabled={busy}
        onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file) void load(file);}}/></label>
      <button className="btn btn-secondary btn-sm" type="button" disabled={busy} onClick={()=>load()}>USB 读取 Android</button>
    </div>
    {busy && <span role="status">正在读取，请稍候…</span>}
    {scan && <>
      <span>{source} · {scan.model || '型号未知'} · {scan.storage || '容量待核对'}{h && scan.storage?'（推算）':''} · {scan.os || '系统未知'}</span>
      {h && <div style={{display:'grid',gap:7,background:'#edf5f2',padding:14,borderRadius:12}}>
        <strong>硬件与系统</strong>
        <span>芯片 {h.soc||'未知'} · 屏幕 {h.screen||'未知'}</span>
        {!!h.rates?.length && <span>显示模式 {h.rates.join(' / ')} Hz</span>}
        <small>设备代号 {h.product||'—'} · 区域代码 {h.region||'—'}</small>
        <span>引导加载程序 {h.boot} · 启动验证 {h.verified||'未知'}</span>
        <small>安全补丁 {h.patch||'未知'} · 系统自报值，无法证明原装或无维修。</small>
        {h.build && <small>{h.build}</small>}
        <span>系统可见内存 {h.ram??'—'} GiB</span>
        <span>数据分区 {h.total??'—'} GiB · 可用 {h.free??'—'} GiB</span>
        <strong>电池现场读数 · {h.charging}</strong>
        <span>电量 {h.level??'—'}% · {h.temperature??'—'} °C · {h.voltage??'—'} mV</span>
        {h.learned && <span>系统学习容量 {h.learned} mAh</span>}
        {h.reference && <span>系统参考容量 {h.reference} mAh</span>}
        {h.range && <span>学习容量范围 {h.range[0]}–{h.range[1]} mAh</span>}
        {(!h.range || h.range[0]===h.range[1]) && <strong style={{color:'#975214'}}>缺少不同学习读数，暂不判断电池衰减。</strong>}
        {h.ratio!=null && <small>容量比约 {h.ratio}%，仅作参考，不作为官方健康度或估价依据。</small>}
        <small>请与「关于本机」核对推算版本。若系统未返回健康度或循环次数，可拍电池设置页补录。</small>
      </div>}
      <span>电池健康 {scan.batteryHealth==null?'未知':scan.batteryHealth+'%'} · 循环 {scan.cycles??'未知'}</span>
      <button className="btn btn-primary btn-sm" type="button" onClick={()=>{setMessage(apply(scan,source));setScan(undefined);}}>确认并填入</button>
    </>}
    {message && <span role="status">{message}</span>}
  </section>;
}

export function Review({finding,id,done}:{finding:Finding,id:string,done:(d:PassportDetail)=>void}) {
  const needsNote=['mismatch','unclear'].includes(finding.kind??'');
  const [severity,setSeverity]=useState<Severity>(finding.severity);
  const [note,setNote]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  return <form className="assist" onSubmit={async e=>{
    e.preventDefault();
    setBusy(true);
    try {
      done(await request<PassportDetail>('/api/passports/'+id+'/review',{method:'POST',body:JSON.stringify({findingId:finding.id,severity,note})}));
    } catch(e){setError(e instanceof Error?e.message:'复核失败');}
    finally {setBusy(false);}
  }}>
    <div><select aria-label="复核结果" value={severity} onChange={e=>setSeverity(e.target.value as Severity)}>
      <option value="major">重点确认</option><option value="minor">轻微瑕疵</option><option value="info">仅说明，不扣分</option>
    </select>
    <input aria-label="复核说明" maxLength={160} placeholder={needsNote?'请补拍或填写核对说明':'更正时请填写理由'} value={note} required={needsNote||severity!==finding.severity} onChange={e=>setNote(e.target.value)}/>
    <button className="btn btn-secondary btn-sm" disabled={busy}>{needsNote?'保存核对说明':note||severity!==finding.severity?'保存更正':'确认 AI 判断'}</button></div>
    {error && <span role="alert">{error}</span>}
  </form>;
}
