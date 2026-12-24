import {promisify} from 'node:util';
import {gzip,gzipSync,createGzip} from 'node:zlib';
import {sheetMarket} from './sheet-market.mjs';
const market=sheetMarket();
import http from 'node:http';
import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
const root=new URL('./',import.meta.url);
const routes=new Map(Object.entries({
  '/':['index.html','text/html; charset=utf-8'],
  '/index.html':['index.html','text/html; charset=utf-8'],
  '/whitepaper.html':['whitepaper.html','text/html; charset=utf-8'],
  '/privacy.html':['privacy.html','text/html; charset=utf-8'],
  '/whitepaper.css':['whitepaper.css','text/css'],
  '/pay.html':['pay.html','text/html; charset=utf-8'],
  '/sheet.html':['sheet.html','text/html; charset=utf-8'],
  '/sheet-market.js':['sheet-market.js','text/javascript'],
  '/pay-staging.js':['pay-staging.js','text/javascript'],
  '/pay.css':['pay.css','text/css'],
  '/sweepstakes.html':['sweepstakes.html','text/html; charset=utf-8'],
  '/sweepstakes':['sweepstakes.html','text/html; charset=utf-8'],
  '/community.js':['community.js','text/javascript'],
  '/community.css':['community.css','text/css'],
  '/rewards.html':['rewards.html','text/html; charset=utf-8'],
  '/rewards':['rewards.html','text/html; charset=utf-8'],
  '/rewards.css':['rewards.css','text/css'],
  '/rewards.js':['rewards.js','text/javascript'],
  '/nexus':['sheety-nexus.html','text/html; charset=utf-8'],
  '/quantum':['quantum-sheet.html','text/html; charset=utf-8'],
  '/gaming.html':['gaming.html','text/html; charset=utf-8'],
  '/dock-shuttle.png':['dock-shuttle.png','image/png'],
  '/orbital-observatory.webp':['orbital-observatory.webp','image/webp'],
  '/station-flight.js':['station-flight.js','text/javascript'],
  '/galaxy-map.js':['galaxy-map.js','text/javascript'],
  '/deep-field.js':['deep-field.js','text/javascript'],
  '/three.module.min.js':['three.module.min.js','text/javascript'],
  '/three-LICENSE.txt':['three-LICENSE.txt','text/plain'],
  '/experience.js':['experience.js','text/javascript'],
  '/scenes.js':['scenes.js','text/javascript'],
  '/universe.css':['universe.css','text/css'],
  '/universe-icon.svg':['universe-icon.svg','image/svg+xml']
}));
if((await stat(new URL('universe-poster.jpg',root)).catch(()=>null))?.isFile())routes.set('/universe-poster.jpg',['universe-poster.jpg','image/jpeg']);
if((await stat(new URL('horizon-poster.jpg',root)).catch(()=>null))?.isFile())routes.set('/horizon-poster.jpg',['horizon-poster.jpg','image/jpeg']);
// Retired pages (master directive V1.9). While a page's file is still in the release
// package it is served as before. Once the package stops carrying it, its address
// answers with a redirect to the hub (or 404 for a script), never a failed start.
// A retired stylesheet goes to the shared one; a retired script answers empty while caches turn over.
const retired=new Map([['/pay.html','/rewards.html'],['/nexus','/#universe'],
  ['/pay.css','/universe.css'],['/community.css','/universe.css'],['/whitepaper.css','/universe.css'],['/rewards.css','/universe.css'],
  ['/pay-staging.js',204],['/sheet-market.js',204]]);
// Old addresses that never had a file of their own follow the page they belonged to.
const aliases=new Map([['/pay','/pay.html'],['/pay/','/pay.html'],['/wallet','/pay.html'],['/wallet.html','/pay.html'],
  ['/nexus/','/nexus'],['/nexus.html','/nexus'],['/sheety-nexus.html','/nexus'],['/sheety-nexus-mobile.html','/nexus']]);
const gone=new Map();
const cache=new Map();
// Decoration only: the hub must start and every link must work without it (the page checks before it draws).
const optional=new Set(['/deep-field.js']);
for(const [path,[file,type]] of routes){
  if(retired.has(path)&&!(await stat(new URL(file,root)).catch(()=>null))?.isFile()){gone.set(path,retired.get(path));continue}
  if(optional.has(path)&&!(await stat(new URL(file,root)).catch(()=>null))?.isFile())continue
  cache.set(path,{body:await readFile(new URL(file,root)),type});
}
const portalPolicy="default-src 'none'; connect-src 'self' https://onda.sheethole.net https://onda-staging.sheethole.net; style-src 'self'; img-src 'self' https://abyss.sheethole.net https://abyss-staging.sheethole.net; script-src 'self'; media-src 'self'; frame-src https://www.youtube-nocookie.com https://www.tiktok.com; frame-ancestors 'none'; base-uri 'none'";
const raceBytes=cache.get('/quantum').body
const raceTag='"'+createHash('sha256').update(raceBytes).digest('hex')+'"'
let raceGzip
const quantumHtml=cache.get('/quantum').body.toString('utf8');
const cspHash=source=>"'sha256-"+createHash('sha256').update(source.replace(/\r\n?/g,'\n')).digest('base64')+"'";
const quantumScripts=Array.from(quantumHtml.matchAll(/<script>([\s\S]*?)<\/script>/g),match=>cspHash(match[1]));
const quantumStyles=Array.from(quantumHtml.matchAll(/<style>([\s\S]*?)<\/style>/g),match=>cspHash(match[1]));
const modular=quantumHtml.includes('/orbit/assets/quantum-');
const quantumPolicy=[
  modular?"img-src 'self' data:":"img-src data:", modular?"media-src 'self' data:":"media-src data:",
  "default-src 'none'",
  modular?"script-src 'self'":'script-src '+quantumScripts.join(' '),
  'style-src '+quantumStyles.join(' ')+" 'unsafe-hashes' "+cspHash('width:48%'),
  (modular?"connect-src 'self' ":"connect-src ")+"https://onda.sheethole.net wss://onda.sheethole.net",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ');
function nexusEdition(nexusBytes){
const nexusTag='W/"'+createHash('sha256').update(nexusBytes).digest('hex')+'"';

const nexusHtml=nexusBytes.toString('utf8');
const nexusScripts=Array.from(nexusHtml.matchAll(/<script>([\s\S]*?)<\/script>/g),match=>cspHash(match[1]));
const nexusStyles=Array.from(nexusHtml.matchAll(/<style>([\s\S]*?)<\/style>/g),match=>cspHash(match[1]));
const nexusPolicy=[
  "default-src 'none'",
  "img-src data: blob:",
  'script-src '+nexusScripts.join(' '),
  'style-src '+nexusStyles.join(' '),
  "connect-src 'self' https://onda.sheethole.net wss://onda.sheethole.net",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ');
return {body:nexusBytes,policy:nexusPolicy,etag:nexusTag};
}
const fullNexus=cache.has('/nexus')?nexusEdition(cache.get('/nexus').body):null
const mobileFile=new URL('sheety-nexus-mobile.html',root)
const mobileNexus=fullNexus&&(await stat(mobileFile).catch(()=>null))?.size ? nexusEdition(await readFile(mobileFile)) : fullNexus
function nexusFor(req){
  const h=req.headers
  return h['save-data']==='on' || h['sec-ch-ua-mobile']==='?1' || /Android|iPhone|iPad|iPod|Mobile/i.test(h['user-agent']||'') ? mobileNexus : fullNexus
}

// Stream the optional material maps. No pack data is put in the boot cache.
const hdAssets=new Map()
const hdIndex=new URL('nexus-hd/index.json',root)
if((await stat(hdIndex).catch(()=>null))?.isFile()){
  for (const {name,hash,bytes} of JSON.parse(await readFile(hdIndex,'utf8'))){
    if(!/^[a-z-]+$/.test(name)||!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid HD manifest')
    const file=new URL('nexus-hd/'+name+'.png',root)
    if((await stat(file)).size!==bytes)throw Error('Incomplete HD pack')
    hdAssets.set('/nexus-hd/'+hash+'/'+name+'.png',{file,bytes})
  }
}
const movies=new Map();
for(const name of ['horizon.mp4','universe-background.mp4']){
  const file=new URL(name,root);
  const size=(await stat(file).catch(()=>null))?.size || 0;
  if(size)movies.set('/'+name,{file,size});
}
http.createServer(async(req,res)=>{
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,{Allow:'GET, HEAD'}).end();
  const path=req.url.split('?')[0];
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  // The account view is a dialog on the hub; these two addresses were only ever bookmarks.
  if(path==='/account'||path==='/sheet-id')return res.writeHead(302,{Location:'/#account','Cache-Control':'no-store','Content-Security-Policy':portalPolicy}).end();
  const lost=gone.has(path)?path:gone.has(aliases.get(path))?aliases.get(path):gone.has('/nexus')&&/^\/nexus(?:-hd)?\//.test(path)?'/nexus':null;
  if(lost){
    res.setHeader('Content-Security-Policy',portalPolicy);
    const to=gone.get(lost);
    if(to===204)return res.writeHead(204,{'Cache-Control':'no-store'}).end();
    // The old query string is not carried over.
    return res.writeHead(302,{Location:to,'Cache-Control':'no-store'}).end();
  }
  res.setHeader('Content-Security-Policy',path==='/nexus'?nexusFor(req).policy:path==='/quantum'?quantumPolicy:portalPolicy);
  if(path==='/api/sheet-market'){const data=await market();res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public, max-age=60'});return res.end(req.method==='HEAD'?undefined:JSON.stringify(data));}
  if(modular&&/^\/orbit\/assets\/[\w.-]+-[\w-]{8,}\.(?:css|js|glb|webp|mp3)$/.test(path)){
    const file=new URL('.'+path,root),ext=path.split('.').pop();
    const mime={js:'text/javascript',css:'text/css',glb:'model/gltf-binary',webp:'image/webp',mp3:'audio/mpeg'};
    const info=await stat(file).catch(()=>null);
    if(!info?.isFile())return res.writeHead(404).end();
    const zip=['js','css'].includes(ext)&&/(?:^|,) *gzip(?:,|$)/.test(req.headers['accept-encoding']||'');
    res.writeHead(200,{'Content-Type':mime[ext],'Cache-Control':'public, max-age=31536000, immutable',Vary:'Accept-Encoding',
      ...(zip?{'Content-Encoding':'gzip'}:{'Content-Length':info.size})});
    if(req.method==='HEAD')return res.end();
    try{await pipeline(createReadStream(file),...(zip?[createGzip({level:3})]:[]),res);}catch{res.destroy();}
    return;
  }
  if(hdAssets.has(path)){
    const {file,bytes}=hdAssets.get(path)
    res.writeHead(200,{'Content-Type':'image/png','Content-Length':bytes,'Cache-Control':'public, max-age=31536000, immutable'})
    if(req.method==='HEAD')return res.end()
    try{await pipeline(createReadStream(file),res)}catch{res.destroy()}
    return
  }
  if(movies.has(path)){
    const {file:movie,size:movieSize}=movies.get(path);
    const range=req.headers.range;
    let start=0,end=movieSize-1;
    if(range){
      const m=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(!m || (!m[1]&&!m[2]))return res.writeHead(416,{'Content-Range':'bytes */'+movieSize}).end();
      if(m[1]) {start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
      else start=Math.max(0,movieSize-Number(m[2]));
      if(start>end || start>=movieSize)return res.writeHead(416,{'Content-Range':'bytes */'+movieSize}).end();
      res.setHeader('Content-Range',`bytes ${start}-${end}/${movieSize}`);
    }
    res.writeHead(range?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1,'Cache-Control':'public, max-age=3600'});
    if(req.method==='HEAD')return res.end();
    try{await pipeline(createReadStream(movie,{start,end}),res);}catch{res.destroy();}
    return;
  }
  if(path==='/nexus'){
    const edition=nexusFor(req);
    res.setHeader('Vary','Accept-Encoding, User-Agent, Sec-CH-UA-Mobile, Save-Data');
    res.setHeader('ETag',edition.etag);
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    if(req.headers['if-none-match']===edition.etag)return res.writeHead(304).end();
    const zip=(req.headers['accept-encoding']||'').split(',').some(t=>/^gzip$/i.test(t.trim()));
    let body=edition.body;
    if(zip){
      try{
        edition.gzip ||= promisify(gzip)(edition.body,{level:3});
        body=await edition.gzip;
        res.setHeader('Content-Encoding','gzip');
      }catch{edition.gzip=null;}
    }
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':body.length});
    return res.end(req.method==='HEAD'?undefined:body);
  }
  if(path==='/quantum'){
    res.setHeader('Vary','Accept-Encoding')
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate')
    res.setHeader('ETag','W/'+raceTag)
    if(req.headers['if-none-match']==='W/'+raceTag)return res.writeHead(304).end()
    const zip=(req.headers['accept-encoding']||'').split(',').some(t=>/^gzip$/i.test(t.trim()))
    if(zip&&!raceGzip)raceGzip=gzipSync(raceBytes,{level:3})
    const body=zip?raceGzip:raceBytes
    if(zip)res.setHeader('Content-Encoding','gzip')
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':body.length})
    return res.end(req.method==='HEAD'?undefined:body)
  }
  const asset=cache.get(path);
  if(!asset)return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':asset.type});
  res.end(req.method==='HEAD'?undefined:asset.body);
}).listen(Number(process.env.PORT),'127.0.0.1');




