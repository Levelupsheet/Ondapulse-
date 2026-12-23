// Master directive V1.9, S-03: the hub server keeps starting when a retired page leaves the
// release package, and the page's old address redirects to the hub instead of failing.
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,copyFile,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {createServer} from 'node:net'
import {fileURLToPath} from 'node:url'
const src=fileURLToPath(new URL('../deploy/universe/',import.meta.url))
const freePort=()=>new Promise(done=>{const s=createServer().listen(0,'127.0.0.1',()=>{const {port}=s.address();s.close(()=>done(port))})})
async function portal(without){
 const dir=await mkdtemp(join(tmpdir(),'portal-')),port=await freePort()
 for(const name of ['portal.mjs','sheet-market.mjs'])await copyFile(join(src,name),join(dir,name))
 const names=[...(await readFile(join(dir,'portal.mjs'),'utf8')).matchAll(/:\['([\w.-]+)','/g)].map(m=>m[1])
 for(const name of names)if(!without.includes(name))await writeFile(join(dir,name),name.endsWith('.html')?'<!doctype html><title>'+name+'</title>':'')
 const child=spawn(process.execPath,['portal.mjs'],{cwd:dir,env:{...process.env,PORT:String(port)},stdio:'ignore'})
 const get=(path,headers={})=>fetch('http://127.0.0.1:'+port+path,{redirect:'manual',headers})
 for(let i=0;i<100;i++){try{await get('/');break}catch{await new Promise(r=>setTimeout(r,50))}}
 return {get,async stop(){child.kill();await new Promise(r=>child.once('exit',r));await rm(dir,{recursive:true,force:true})}}
}
test('with every file present the retired pages are still served as before',async()=>{
 const p=await portal([])
 try{
  for(const path of ['/','/pay.html','/nexus','/quantum','/rewards'])assert.equal((await p.get(path)).status,200,path)
  assert.equal((await p.get('/nope')).status,404)
 }finally{await p.stop()}
})
test('without the Pay and Nexus files the server starts and their addresses redirect to the hub',async()=>{
 const p=await portal(['pay.html','pay-staging.js','sheety-nexus.html'])
 try{
  for(const path of ['/pay.html','/pay.html?x=1','/pay','/nexus','/nexus/room','/nexus-hd/abc/wall.png']){
   const r=await p.get(path)
   assert.equal(r.status,302,path);assert.equal(r.headers.get('location'),'/');assert.equal(r.headers.get('cache-control'),'no-store')
  }
  assert.equal((await p.get('/nexus',{'user-agent':'iPhone Mobile'})).status,302)
  assert.equal((await p.get('/pay-staging.js')).status,404)
  // Everything else is untouched, including the stylesheet and price script the $SheeT page shares.
  for(const path of ['/','/sheet.html','/pay.css','/sheet-market.js','/quantum','/rewards','/sweepstakes','/privacy.html'])assert.equal((await p.get(path)).status,200,path)
 }finally{await p.stop()}
})
