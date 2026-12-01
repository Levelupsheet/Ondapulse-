import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
const root=new URL('./',import.meta.url);
const routes=new Map(Object.entries({
  '/':['index.html','text/html; charset=utf-8'],
  '/index.html':['index.html','text/html; charset=utf-8'],
  '/gaming.html':['gaming.html','text/html; charset=utf-8'],
  '/experience.js':['experience.js','text/javascript'],
  '/scenes.js':['scenes.js','text/javascript'],
  '/universe.css':['universe.css','text/css']
}));
const cache=new Map();
for(const [path,[file,type]] of routes)cache.set(path,{body:await readFile(new URL(file,root)),type});
const movie=new URL('horizon.mp4',root);
const movieSize=(await stat(movie).catch(()=>null))?.size || 0;
http.createServer(async(req,res)=>{
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,{Allow:'GET, HEAD'}).end();
  const path=req.url.split('?')[0];
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; script-src 'self'; media-src 'self'; frame-src https://www.youtube-nocookie.com https://www.tiktok.com; frame-ancestors 'none'; base-uri 'none'");
  if(path==='/horizon.mp4' && movieSize){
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
    res.writeHead(range?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1});
    if(req.method==='HEAD')return res.end();
    try{await pipeline(createReadStream(movie,{start,end}),res);}catch{res.destroy();}
    return;
  }
  const asset=cache.get(path);
  if(!asset)return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':asset.type});
  res.end(req.method==='HEAD'?undefined:asset.body);
}).listen(Number(process.env.PORT),'127.0.0.1');
