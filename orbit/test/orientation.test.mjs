import test from 'node:test'
import assert from 'node:assert/strict'
import {rotationGuide} from '../src/orientation.ts'

// Model the browser API boundary only. Physical rotation is a separate gate.
function screenMock(t,{phone=true,installed=false,lock}={}){
 const listeners={},guide={hidden:true},button={hidden:true}
 const landscape={matches:false,addEventListener:(_,fn)=>listeners.rotate=fn}
 const removed=[]
 for(const [key,value] of Object.entries({
  screen:{orientation:{lock,unlock:()=>removed.push('lock')}},
  window:{addEventListener:(name,fn)=>listeners[name]=fn},
  document:{getElementById:name=>name==='turn'?guide:button},
  matchMedia:query=>query.includes('orientation')?landscape:{matches:query.includes('standalone')?installed:phone}
 })){
  const old=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]})
 }
 return {phase:rotationGuide(true),guide,button,removed,
  turn:x=>{landscape.matches=x;listeners.rotate()},close:()=>listeners.pagehide()}
}
test('portrait fallback follows physical rotation through both films without a native API',t=>{
 const s=screenMock(t)
 s.phase(true);assert.equal(s.guide.hidden,false);assert.equal(s.button.hidden,true)
 s.turn(true);assert.equal(s.guide.hidden,true)
 s.phase(false);assert.equal(s.guide.hidden,false);assert.match(s.guide.textContent,/upright/)
 s.turn(false);assert.equal(s.guide.hidden,true)
})
test('desktop and non-installed tabs never request landscape',t=>{
 const s=screenMock(t,{phone:false,installed:true,lock:()=>assert.fail()})
 for(const phase of [true,false]){
  s.phase(phase)
  for(const view of [true,false]){
   s.turn(view);assert.ok(s.guide.hidden&&s.button.hidden)
  }
 }
})
test('a rejected native lock leaves a manual cue and never calls unlock',async t=>{
 const s=screenMock(t,{installed:true,lock:async()=>{throw Error('OS preference')}})
 s.phase(true);assert.equal(s.button.hidden,false)
 await s.button.onclick()
 assert.ok(s.button.hidden&&!s.guide.hidden)
 s.phase(false);s.close()
 assert.deepEqual(s.removed,[])
})
test('only a user gesture acquires a lock and a late grant is released once',async t=>{
 let grant,requests=0
 const s=screenMock(t,{installed:true,lock:async target=>{
  assert.equal(target,'landscape');requests++;return new Promise(resolve=>grant=resolve)
 }})
 s.phase(true);assert.equal(requests,0)
 const pending=s.button.onclick()
 await s.button.onclick()
 assert.equal(requests,1)
 s.phase(false);grant();await pending;s.close()
 assert.deepEqual(s.removed,['lock'])
})
test('an installed landscape lock expires at takeoff, including after a rotation event',async t=>{
 const s=screenMock(t,{installed:true,lock:async()=>{}})
 s.phase(true);await s.button.onclick();s.turn(true)
 assert.equal(s.removed.length,0)
 s.phase(false);s.close()
 assert.deepEqual(s.removed,['lock'])
})
