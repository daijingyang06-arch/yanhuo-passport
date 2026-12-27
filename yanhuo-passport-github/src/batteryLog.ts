export function batteryReader() {
  const cycles=new Set<number>();
  const learned=new Set<number>();
  const design=new Set<number>();
  const full=new Set<number>();
  let tail='';
  function push(text:string){
    const rows=(tail+text).split('\n');
    tail=rows.pop()!.slice(-4096);
    for(const row of rows){
      if(row.length>4096) continue;
      const cycle=row.match(/(?:^|\s|[,;{])(?:m?battery[_ ]?cycle[_ ]?count|cycle[_ ]?count|POWER_SUPPLY_CYCLE_COUNT|MF_02)\s*[:=]\s*(\d{1,5})(?=[\s,;}]|$)/i);
      if(cycle && +cycle[1]<=20000) cycles.add(+cycle[1]);
      const value=row.match(/(?:^|\s)(Last learned battery capacity|Estimated battery capacity|charge_full_design|charge_full|batteryFullChargeUah|batteryFullChargeDesignCapacityUah)\s*[:=]\s*(\d+)\s*(mAh|uAh)?\s*$/i);
      if(!value) continue;
      const [_,key,raw,unit]=value;
      const n=Number(raw)/(unit?.toLowerCase()==='mah'||(!unit && /capacity$/i.test(key))?1:1000);
      if(n<300||n>30000) continue;
      (/learned/i.test(key)?learned:/design|estimated/i.test(key)?design:full).add(Math.round(n));
    }
  }
  const single=(s:Set<number>)=>s.size===1?[...s][0]:null;
  return {push,finish(){push('\n');return {cycles:single(cycles),conflict:cycles.size>1,full:single(full),learned:single(learned),design:single(design)}}};
}

export async function parseBatteryFile(file:File){
  const reader=batteryReader();
  const decoder=new TextDecoder();
  let bytes=0;
  const sink=new WritableStream<Uint8Array>({write(chunk){
    bytes+=chunk.length;
    if(bytes>256*1024*1024) throw Error('主日志超过 256 MB，请选择较小的报告');
    reader.push(decoder.decode(chunk,{stream:true}));
  }});
  if(/\.zip$/i.test(file.name)){
    const {ZipReader,BlobReader}=await import('@zip.js/zip.js');
    const zip=new ZipReader(new BlobReader(file),{useWebWorkers:false});
    try{
      const entry=(await zip.getEntries()).find(e=>/(^|\/)bugreport[^/]*\.txt$/i.test(e.filename));
      if(!entry||entry.directory) throw Error('未找到 bugreport 主日志，请选择内层诊断 ZIP 或 TXT');
      if(entry.uncompressedSize>256*1024*1024) throw Error('主日志超过 256 MB');
      await entry.getData(sink,{checkSignature:true});
    }finally{await zip.close()}
  } else await file.stream().pipeTo(sink);
  reader.push(decoder.decode());
  return reader.finish();
}
