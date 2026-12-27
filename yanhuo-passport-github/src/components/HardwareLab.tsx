import {useState,useRef,useEffect} from 'react';
import {createPortal} from 'react-dom';
import type {Checks,TestResult} from '../../shared/types';
import {parseBatteryFile} from '../batteryLog';

const names=['纯色坏点','触控网格','前置相机','后置相机','录音与回放'];
const colors=['#fff','#000','#f00','#0f0','#00f','#888'];
type Props={checks:Checks;update:(patch:Partial<Checks>)=>void};
export function HardwareLab({checks,update}:Props){
  const [mode,setMode]=useState(-1);
  const [index,setIndex]=useState(0);
  const [cells,setCells]=useState(new Set<number>());
  const [msg,setMsg]=useState('');
  const [audio,setAudio]=useState('');
  const [ready,setReady]=useState(false);
  const [played,setPlayed]=useState(false);
  const [results,setResults]=useState<Record<number,TestResult>>({});
  const video=useRef<HTMLVideoElement>(null);

  useEffect(()=>{
    if(mode<0)return;
    const old=document.body.style.overflow;
    document.body.style.overflow='hidden';
    let closed=false,stream:MediaStream|undefined,url='',timer=0;
    const close=()=>exit();
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};
    window.addEventListener('keydown',key);
    window.addEventListener('pagehide',close);
    async function start(){
      if(mode<2)return;
      try{
        let matched=true;
        stream=await navigator.mediaDevices.getUserMedia(mode===4?{audio:true}:{video:{facingMode:{exact:mode===2?'user':'environment'}}}).catch(async error=>{
          if(mode===4||error.name!=='OverconstrainedError')throw error;
          matched=false;
          return navigator.mediaDevices.getUserMedia({video:true});
        });
        if(closed){stream.getTracks().forEach(t=>t.stop());return}
        if(mode!==4){
          const v=video.current!;
          v.srcObject=stream;
          await v.play();
          if(!closed){
            setReady(matched);
            if(!matched)setMsg('仅预览默认相机，浏览器未确认镜头方向。请用待验手机的相机应用分别核对后，在下方手动填写。');
          }
        }else{
          const rec=new MediaRecorder(stream);
          rec.ondataavailable=e=>{
            if(closed)return;
            if(!e.data.size){setMsg('没有录到声音数据，请关闭后重试');return}
            url=URL.createObjectURL(e.data);
            setAudio(url);
          };
          rec.start();
          timer=window.setTimeout(()=>{if(rec.state==='recording')rec.stop();stream?.getTracks().forEach(t=>t.stop())},5000);
        }
      }catch{
        stream?.getTracks().forEach(t=>t.stop());
        if(!closed)setMsg('无法打开设备，请检查 HTTPS、浏览器权限和硬件支持。未自动判定故障。');
      }
    }
    void start();
    return ()=>{closed=true;clearTimeout(timer);document.body.style.overflow=old;window.removeEventListener('keydown',key);window.removeEventListener('pagehide',close);stream?.getTracks().forEach(t=>t.stop());if(url)URL.revokeObjectURL(url);if(mode<2 && document.fullscreenElement) void document.exitFullscreen()};
  },[mode]);
  function open(i:number){
    setReady(false);setPlayed(false);setAudio('');setIndex(0);setCells(new Set());setMsg('');setMode(i);
    if(i<2)void document.documentElement.requestFullscreen?.().catch(()=>{});
  }
  function exit(){
    if(document.fullscreenElement)void document.exitFullscreen();
    setMode(-1);
  }
  function mark(i:number,r:TestResult){
    const next={...results,[i]:r};
    setResults(next);
    const tests={...checks.tests};
    if(i<4){
      const base=i<2?0:2;
      const pair=[next[base],next[base+1]];
      tests[base===0?'screen':'cameras']=pair.includes('fail')?'fail':pair.every(v=>v==='pass')?'pass':'untested';
    }else tests[i===4?'mic':'speakers']=r;
    update({tests});
    if(mode!==4)exit();
  }
  const buttons=(i:number,canPass:boolean)=><div className="lab-actions">
    <button type="button" disabled={!canPass} onClick={()=>mark(i,'pass')}>正常</button>
    <button type="button" onClick={()=>mark(i,'fail')}>异常</button>
    <span>{results[i]==='pass'?'已选正常':results[i]==='fail'?'已选异常':''}</span>
  </div>;
  return <section className="form-section assist">
    <strong>本机功能检测</strong>
    <small>请在待验手机上打开本页。这里检测当前浏览器所在设备，USB 连接不会切换测试对象。结果在下方自测表确认并保存。预览和录音仅在本机使用。</small>
    <button type="button" className="btn btn-secondary btn-sm" onClick={async()=>{try{await navigator.clipboard.writeText(location.href);setMsg('已复制，请在同一网络的待验手机打开。localhost 地址仅适用于本机。')}catch{setMsg(location.href)}}}>复制当前检测页地址</button>
    {mode<0 && msg && <small>{msg}</small>}
    <div>{names.map((n,i)=><button type="button" className="btn btn-secondary btn-sm" key={n} onClick={()=>open(i)}>{n}{i<4&&results[i]?(results[i]==='pass'?' ✓':' · 异常'):''}</button>)}</div>
    <small>纯色时点屏幕换色，观察固定亮点、黑点；网格请用手指慢慢划过每一格。两项均确认后才标记屏幕正常。前后相机同理。</small>
    {mode>=0 && createPortal(<div role="dialog" aria-label={names[mode]} className="lab-layer">
      <div className="lab-actions"><strong>{names[mode]}</strong><button type="button" onClick={exit}>结束</button></div>
      {mode===0 && (index<colors.length?<button type="button" aria-label="下一种颜色" style={{position:'absolute',inset:0,background:colors[index],border:0}} onClick={()=>setIndex(index+1)}/>:<><p>六种颜色下是否有固定异常点？无法确认请直接结束。</p>{buttons(0,true)}</>)}
      {mode===1 && <>
        <div className="lab-grid" onPointerDown={paint} onPointerMove={paint}>
          {Array.from({length:96},(_,i)=><span key={i} style={{background:cells.has(i)?'#31cba1':'#364153'}}/>)}
        </div><span>已覆盖 {cells.size}/96 格 · 空白处请重复划过</span>{buttons(1,cells.size===96)}
      </>}
      {(mode===2||mode===3)&&<><video ref={video} muted playsInline style={{width:'100%',maxHeight:'58dvh'}}/><p>移动远近物体，观察成像、对焦和黑斑。</p>{ready&&buttons(mode,true)}</>}
      {mode===4 && !msg && (!audio?<p>授权后录制 5 秒，请说一句话。</p>:<>
        <p>断开耳机与蓝牙音箱，以适中音量回放。若无声且无法区分故障来源，请保留未测。</p>
        <audio controls src={audio} onEnded={()=>setPlayed(true)}/>
        {played&&<><span>麦克风 · 录音是否清晰</span>{buttons(4,true)}<span>扬声器 · 回放是否正常，听筒请另行通话确认</span>{buttons(5,true)}</>}
      </>)}
      {msg&&<p>{msg}</p>}
    </div>,document.body)}
  </section>;
  function paint(e:React.PointerEvent<HTMLDivElement>){
    if(!e.buttons)return;
    const r=e.currentTarget.getBoundingClientRect();
    const x=Math.floor((e.clientX-r.left)*8/r.width),y=Math.floor((e.clientY-r.top)*12/r.height);
    if(x>=0&&x<8&&y>=0&&y<12)setCells(prev=>new Set(prev).add(y*8+x));
  }
}

export function DiagnosticRecords({checks,update}:Props){
  const [log,setLog]=useState<ReturnType<ReturnType<typeof import('../batteryLog').batteryReader>['finish']>>();
  const [status,setStatus]=useState('');
  const [loading,setLoading]=useState(false);
  const [receipt,setReceipt]=useState('');
  return <section className="form-section assist">
    <strong>小米电池诊断 · 可选</strong>
    <small>在待验手机开发者选项生成错误报告，选择诊断 ZIP 或主日志 TXT。原文件仅在浏览器读取。请核对设备，只有确认的循环次数会写入自测表。</small>
    <input type="file" aria-label="选择小米诊断日志" accept=".zip,.txt,.log" disabled={loading} onChange={async e=>{
      const file=e.target.files?.[0];e.target.value='';if(!file)return;
      setLoading(true);setLog(undefined);setStatus('正在本地解析…');
      try{setLog(await parseBatteryFile(file));setStatus('')}
      catch{setStatus('解析失败，请选择未加密的内层 ZIP 或 bugreport 主 TXT，主日志上限 256 MB。')}
      finally{setLoading(false)}
    }}/>
    <span role="status">{status}</span>
    {log && <>
      <span>循环次数 · {log.conflict?'存在多个不同读数，请人工核实':log.cycles??'日志未提供'}</span>
      <small>参考容量 {log.design??'—'} mAh · 满充 {log.full??'—'} mAh · 学习容量 {log.learned??'—'} mAh</small>
      {log.cycles!=null && <button type="button" className="btn btn-secondary btn-sm" onClick={()=>update({cycles:log.cycles,cycleFromLog:true})}>采用 {log.cycles} 次{checks.cycles!=null?'（替换原读数）':''}</button>}
    </>}
    {checks.cycleFromLog && <button type="button" className="btn btn-secondary btn-sm" onClick={()=>update({cycles:null,cycleFromLog:false})}>清除日志读数 · {checks.cycles} 次</button>}
    <strong>维修与换件核对</strong>
    <a target="_blank" rel="noreferrer" className="text-link" href="https://service.order.mi.com/cservice/repairinfoEx">打开小米售后进度查询 ↗</a>
    <small>仅核对自己有权查看的记录。可粘贴脱敏后的维修项目文字，离开本页即清除。没有查到记录不能证明从未维修。</small>
    <textarea aria-label="脱敏维修项目" placeholder="例如：更换电池、屏幕总成。请勿填写姓名、订单号或序列号。" maxLength={1000} value={receipt} onChange={e=>setReceipt(e.target.value)}/>
    {receipt&&<small>文字中提及的部件（请核对是否实际更换） · {['屏幕','显示屏','电池','主板','摄像头','后盖','尾插','扬声器','麦克风'].filter(k=>receipt.includes(k)).join('、')||'未识别'}</small>}
    <select aria-label="维修记录来源" value={checks.repairSource??'未核实'} onChange={e=>update({repairSource:e.target.value,repairNote:''})}>
      {['未核实','卖家自述','卖家核对售后工单','卖家核对维修凭证'].map(k=><option key={k}>{k}</option>)}
    </select>
    {checks.repairSource && checks.repairSource!=='未核实' && <input aria-label="公开维修说明" placeholder="公开说明，如 2025 年更换电池" required maxLength={160} value={checks.repairNote??''} onChange={e=>update({repairNote:e.target.value})}/>}
  </section>
}

export function RecordSummary({checks}:{checks:Checks}){
  return <div className="seller-note">
    <strong>维修与换件 · {checks.repairSource||'未核实'}</strong>
    {checks.repairNote && <p>{checks.repairNote}</p>}
    <p>记录由卖家提供，无法排除其他维修。</p>
    {checks.cycles!=null&&<p>电池循环 {checks.cycles} 次 · {checks.cycleFromLog?'卖家导入诊断日志':'卖家录入'}</p>}
  </div>
}
