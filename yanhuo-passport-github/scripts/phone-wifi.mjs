import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
const host='10.194.112.215';
const net=os.networkInterfaces().WLAN?.find(i=>i.address===host);
if(!net) throw Error('WLAN address changed');
const number=ip=>ip.split('.').reduce((a,b)=>(a<<8)+Number(b),0);
const allowed=req=>((number(req.socket.remoteAddress)^number(host))&number(net.netmask))===0;
const root='tools/lan-cert/';
const cert=fs.readFileSync(root+'server.crt');
if(!new crypto.X509Certificate(cert).checkIP(host)) throw Error('Certificate mismatch');
const pin=String(crypto.randomInt(10000000,100000000));
const token=crypto.randomBytes(32).toString('hex');
const origin='https://'+host+':8443';
let attempts=0, reset=Date.now();
const gateway=https.createServer({cert,key:fs.readFileSync(root+'server.key')},(req,res)=>{
  const deny=()=>{res.writeHead(403);res.end('Forbidden')};
  if(!allowed(req)||req.headers.host!==host+':8443'||!/^\/(?!\/)/.test(req.url)) return deny();
  if(!['GET','HEAD'].includes(req.method)&&req.headers.origin!==origin) return deny();
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/pair'&&req.method==='POST'){
    if(Date.now()-reset>60000){attempts=0;reset=Date.now()}
    if(++attempts>10||Number(req.headers['content-length'])!==12) return deny();
    let body='';req.on('data',d=>body+=d);req.on('end',()=>{
      if(body==='pin='+pin) res.setHeader('Set-Cookie','__Host-yh='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800');
      const next=req.headers.cookie?.match(/(?:^|; )__Host-next=(\/[a-zA-Z0-9_-][\w/-]*)(?:;|$)/)?.[1]||'/';
      if(body==='pin='+pin)res.appendHeader('Set-Cookie','__Host-next=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
      res.writeHead(303,{Location:body==='pin='+pin?next:'/?retry'});res.end()
    });return;
  }
  if(!req.headers.cookie?.split('; ').includes('__Host-yh='+token)){
    if(req.method!=='GET')return deny();
    if(!['/','/?retry'].includes(req.url)){
      if(!/^\/(?:inspect\/[\w-]+\/(?:checklist|capture|report)|new|passports|p\/[\w-]+|challenge\/[\w-]+|unbox\/[\w-]+|evidence\/[\w-]+)$/.test(req.url))return deny();
      res.setHeader('Set-Cookie','__Host-next='+req.url+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=300');
      res.writeHead(303,{Location:'/'});return res.end();
    }
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><title>验货护照配对</title><body style="background:#f5f4ef;color:#18382c;padding:12vh 6vw;font:16px sans-serif"><h1>验货护照</h1><p>'+(req.url==='/'?'请输入电脑上的 8 位配对码':'配对码错误，请重试')+'</p><form method="post" action="/pair"><input style="font-size:22px;padding:10px;width:100%;box-sizing:border-box" name="pin" inputmode="numeric" pattern="[0-9]{8}" required><button style="width:100%;margin-top:16px;background:#17553e;color:white;padding:14px;border:0;border-radius:10px;font-size:18px">连接电脑</button></form>');
  }
  if(!/^\/[a-zA-Z0-9._/?&=%+-]*$/.test(req.url)) return deny();
  const headers={host:'localhost:8787'};
  for(const k of ['content-length','content-type','range','accept']) if(req.headers[k]) headers[k]=req.headers[k];
  if(req.method==='POST' && req.url==='/api/scan/usb' && req.headers.origin===origin) headers.origin='http://localhost:8787';
  if(req.method==='POST' && req.url==='/api/evidence-comparison' && req.headers.origin===origin) headers.origin='http://localhost:8787';
  if(req.method==='POST' && /^\/api\/passports\/[\w-]+\/video-analysis$/.test(req.url)) headers.origin='http://localhost:8787';
  const up=http.request({host:'127.0.0.1',port:8787,path:req.url,method:req.method,headers},r=>{
    res.writeHead(r.statusCode,{...r.headers,'cache-control':'private, no-store'});r.pipe(res)
  });
  up.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()});req.pipe(up)
});
gateway.listen(8443,host);
http.createServer((req,res)=>{
 if(!allowed(req)||req.method!=='GET'||!['/','/ca.cer'].includes(req.url)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'application/x-x509-ca-cert','Content-Disposition':'attachment; filename="yanhuo-ca.cer"'});
 res.end(fs.readFileSync(root+'root-ca.cer'))
}).listen(8788,host);
fs.writeFileSync('artifacts/phone-pin.txt',pin);
setTimeout(()=>process.exit(),8*3600000);
