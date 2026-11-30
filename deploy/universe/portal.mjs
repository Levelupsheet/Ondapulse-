import http from 'node:http';
import {readFile} from 'node:fs/promises';
const html = await readFile(new URL('./index.html',import.meta.url));
const css = await readFile(new URL('./universe.css',import.meta.url));
http.createServer((req,res)=>{
  const path=req.url.split('?')[0];
  const page=path==='/' || path==='/index.html';
  if(!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{Allow:'GET, HEAD'}).end();
  if(!page && path!=='/universe.css') return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':page?'text/html; charset=utf-8':'text/css','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'"});
  res.end(req.method==='HEAD'?undefined:page?html:css);
}).listen(Number(process.env.PORT),'127.0.0.1');
