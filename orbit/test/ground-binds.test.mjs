import test from 'node:test'
import assert from 'node:assert/strict'
import {ACTIONS,PAD_ACTIONS,DEFAULT_KEYS,DEFAULT_PAD,FIXED,defaultBinds,parseBinds,serialiseBinds,rebind,unbound,compileBinds,heldBits,padBits,anyHeld,
 keyLabel,padFamily,padGlyph,rumblePlan,padMark,padSettle,padClaims} from '../src/ground-binds.js'

test('bindings: the defaults are the layout the directive names, every action bound, no control used twice',()=>{
 const b=defaultBinds()
 assert.deepEqual(b.keys.up,['KeyW','ArrowUp']);assert.deepEqual(b.keys.strike,['Mouse0','Enter'])
 assert.deepEqual(b.keys.dodge,['Space','Mouse2']);assert.deepEqual(b.keys.skill1.filter(Boolean),['KeyQ'])
 assert.deepEqual(b.keys.skill2.filter(Boolean),['KeyE']);assert.deepEqual(b.keys.ultimate,['KeyR','KeyF'])
 assert.equal(b.keys.pause[0],'Escape')
 for(const scheme of ['keys','pad']){
  const empty=scheme==='keys'?'':-1,seen=new Set()
  for(const action of scheme==='keys'?ACTIONS:PAD_ACTIONS)for(const c of b[scheme][action]){
   assert.equal(b[scheme][action].length,2,action+' has two slots')
   if(c===empty)continue
   assert(!seen.has(c),scheme+' '+c+' bound once');seen.add(c)
  }
 }
 assert.deepEqual(unbound(b,'keys'),[])
 // A pad has no button for "face north" by default; nothing else is missing.
 assert.deepEqual(unbound(b,'pad').filter(a=>a!=='north'),[])
 // The defaults are a copy: editing one does not edit the table.
 b.keys.up[0]='KeyZ';assert.equal(DEFAULT_KEYS.up[0],'KeyW');assert.equal(DEFAULT_PAD.strike[0],0)
})

test('bindings: a stored choice round-trips; rubbish, a missing store and a duplicate fall back safely',()=>{
 let b=rebind(defaultBinds(),'keys','skill1',0,'KeyZ')
 b=rebind(b,'pad','dodge',1,10)
 assert.deepEqual(parseBinds(serialiseBinds(b)),b)
 for(const bad of [null,undefined,'','{','[]','42','{"v":1}','{"v":1,"keys":7,"pad":"x"}','{"v":1,"keys":{"up":"KeyW"}}'])assert.deepEqual(parseBinds(bad),defaultBinds(),String(bad))
 // A hand-edited store that binds one key twice keeps it once; Esc and Start stay on pause.
 const twice=parseBinds(JSON.stringify({v:1,keys:{skill1:['KeyQ',''],skill2:['KeyQ','']},pad:{}}))
 assert.equal([...twice.keys.skill1,...twice.keys.skill2].filter(c=>c==='KeyQ').length,1)
 const stolen=parseBinds(JSON.stringify({v:1,keys:{strike:['Escape',''],pause:['KeyP','']},pad:{strike:[9,-1]}}))
 assert(stolen.keys.pause.includes('Escape'));assert(!stolen.keys.strike.includes('Escape'))
 assert(stolen.pad.pause.includes(9));assert(!stolen.pad.strike.includes(9))
 // Values of the wrong kind are dropped, not kept.
 const typed=parseBinds(JSON.stringify({v:1,keys:{strike:[5,{}]},pad:{dodge:['1',99]}}))
 for(const c of typed.keys.strike)assert.equal(typeof c,'string')
 for(const c of typed.pad.dodge)assert(Number.isInteger(c)&&c>=-1&&c<=16)
})

test('rebinding: the new control moves, the old owner takes the displaced one, pause stays fixed',()=>{
 const start=defaultBinds()
 // A free key replaces the slot.
 let b=rebind(start,'keys','skill1',0,'KeyZ')
 assert.equal(b.keys.skill1[0],'KeyZ');assert.notEqual(b,start);assert.equal(start.keys.skill1[0],'KeyQ','the input is not edited')
 // A key another action holds swaps with what was here.
 b=rebind(start,'keys','skill1',0,'KeyE')
 assert.equal(b.keys.skill1[0],'KeyE');assert.equal(b.keys.skill2[0],'KeyQ')
 // Into an empty slot the other action loses it, and that is reported.
 b=rebind(start,'keys','skill1',1,'KeyE')
 assert.equal(b.keys.skill1[1],'KeyE');assert(!b.keys.skill2.includes('KeyE'));assert.deepEqual(unbound(b,'keys'),['skill2'])
 // Clearing a slot.
 b=rebind(start,'keys','ultimate',1,'')
 assert.deepEqual(b.keys.ultimate,['KeyR',''])
 // Esc cannot be given to a move, and pause cannot lose it.
 assert.equal(rebind(start,'keys','strike',0,'Escape'),start)
 assert.equal(rebind(start,'keys','pause',0,'KeyP'),start)
 assert.equal(rebind(start,'keys','pause',1,'KeyP').keys.pause[1],'KeyP')
 assert.equal(rebind(start,'pad','strike',0,FIXED.pad),start)
 // Pad buttons the same way.
 b=rebind(start,'pad','dodge',0,0)
 assert.equal(b.pad.dodge[0],0);assert.equal(b.pad.strike[0],1)
 // Nonsense is refused.
 assert.equal(rebind(start,'keys','nothing',0,'KeyQ'),start)
 assert.equal(rebind(start,'keys','strike',5,'KeyQ'),start)
 assert.equal(rebind(start,'pad','strike',0,40),start)
 // No sequence of rebinds leaves a control on two actions.
 let many=start
 const codes=['KeyQ','KeyE','Mouse0','Mouse2','Space','KeyZ','KeyW','Enter','KeyR']
 for(let i=0;i<200;i++)many=rebind(many,'keys',ACTIONS[(i*7)%ACTIONS.length],i%2,codes[(i*5)%codes.length])
 const all=ACTIONS.flatMap(a=>many.keys[a]).filter(Boolean)
 assert.equal(new Set(all).size,all.length)
 assert(many.keys.pause.includes('Escape'))
})

test('compiled bindings: held keys, mouse buttons and pad buttons become the rules\' button bits',()=>{
 const c=compileBinds(defaultBinds())
 assert.equal(heldBits(new Set(['Mouse0']),c),1);assert.equal(heldBits(new Set(['Space','KeyQ']),c),2|4)
 assert.equal(heldBits(new Set(['KeyE','KeyF','Mouse2','Enter']),c),8|16|2|1);assert.equal(heldBits(new Set(['KeyW','KeyX']),c),0)
 assert(anyHeld(new Set(['ArrowUp']),c.up));assert(!anyHeld(new Set(['KeyS']),c.up));assert(anyHeld(new Set(['KeyS']),c.down))
 const pad=down=>Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:down.includes(i)?1:0}))
 assert.equal(padBits(pad([0]),c),1);assert.equal(padBits(pad([7,1]),c),3);assert.equal(padBits(pad([2,3,4]),c),4|8|16);assert.equal(padBits(pad([5]),c),16)
 assert.equal(padBits(pad([9,12]),c),0);assert.deepEqual(c.padPause,[9])
 // An analogue trigger counts once it is past half way.
 const soft=pad([]);soft[7]={pressed:false,value:.6};assert.equal(padBits(soft,c),1)
 soft[7]={pressed:false,value:.3};assert.equal(padBits(soft,c),0)
 // After a rebind the old control does nothing and the new one does.
 const moved=compileBinds(rebind(defaultBinds(),'keys','skill1',0,'KeyZ'))
 assert.equal(heldBits(new Set(['KeyQ']),moved),0);assert.equal(heldBits(new Set(['KeyZ']),moved),4)
 assert.equal(padBits(pad([0]),compileBinds(rebind(defaultBinds(),'pad','dodge',0,0))),2)
})

test('key caps: short labels a player recognises',()=>{
 assert.equal(keyLabel('KeyQ'),'Q');assert.equal(keyLabel('Digit4'),'4');assert.equal(keyLabel('Mouse0'),'Click');assert.equal(keyLabel('Mouse2'),'R-click')
 assert.equal(keyLabel('Space'),'Space');assert.equal(keyLabel('Escape'),'Esc');assert.equal(keyLabel('ArrowLeft'),'←');assert.equal(keyLabel('F5'),'F5')
 assert.equal(keyLabel(''),'');assert.equal(keyLabel('IntlBackslash'),'IntlBackslash')
 for(const a of ACTIONS)for(const c of DEFAULT_KEYS[a])assert(keyLabel(c).length<=8,c)
})

test('pad family: from the ids browsers report',()=>{
 for(const id of ['Xbox 360 Controller (XInput STANDARD GAMEPAD)','Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)','045e-02ea-Microsoft X-Box One S pad','HID-compliant game controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)'])
  assert.equal(padFamily(id),'xbox',id)
 for(const id of ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)','Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)','054c-05c4-Sony Computer Entertainment Wireless Controller','DUALSHOCK 4 Wireless Controller','PS5 Controller'])
  assert.equal(padFamily(id),'playstation',id)
 for(const id of ['','Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)','Logitech Dual Action (Vendor: 046d Product: c216)','8BitDo SN30 Pro',null,undefined])
  assert.equal(padFamily(id),'generic',String(id))
})

test('pad glyphs: letters for Xbox, the drawn marks for PlayStation, positions for anything else',()=>{
 assert.deepEqual([0,1,2,3].map(i=>padGlyph('xbox',i).text),['A','B','X','Y'])
 assert([0,1,2,3].every(i=>padGlyph('xbox',i).shape==='letter'))
 assert.deepEqual([0,1,2,3].map(i=>padGlyph('playstation',i).shape),['cross','circle','square','triangle'])
 assert.deepEqual([0,1,2,3].map(i=>padGlyph('generic',i).at),[0,1,2,3])
 assert([0,1,2,3].every(i=>padGlyph('generic',i).shape==='spot'))
 assert.equal(padGlyph('xbox',7).text,'RT');assert.equal(padGlyph('playstation',7).text,'R2');assert.equal(padGlyph('playstation',9).name,'Options');assert.equal(padGlyph('xbox',9).name,'Menu')
 // Every button a binding can hold has a spoken name and something to draw, in each family.
 for(const f of ['xbox','playstation','generic','unknown'])for(let i=0;i<=16;i++){
  const g=padGlyph(f,i);assert(g.name,f+' '+i);assert(g.shape==='cap'?g.text:true,f+' '+i)
 }
 assert.equal(padGlyph('xbox',-1).name,'');assert.equal(padGlyph('xbox',99).shape,'cap')
})

test('rumble: only a heavy new hit, never when motion is reduced, scaled and bounded',()=>{
 assert.equal(rumblePlan(.5,.1,false),null,'reduced motion or no actuator')
 assert.equal(rumblePlan(.2,0,true),null,'a light hit');assert.equal(rumblePlan(.6,.55,true),null,'shake that is only decaying or barely rising')
 assert.equal(rumblePlan(.5,.6,true),null);assert.equal(rumblePlan(NaN,0,true),null)
 const light=rumblePlan(.35,.1,true),heavy=rumblePlan(1,.2,true),over=rumblePlan(4,0,true)
 assert(light&&heavy&&over)
 assert(heavy.strongMagnitude>light.strongMagnitude&&heavy.duration>light.duration)
 for(const r of [light,heavy,over]){assert(r.strongMagnitude<=1&&r.weakMagnitude<=1&&r.strongMagnitude>0);assert(r.duration>=80&&r.duration<=250)}
})

test('device: a pad claims by being used; a drifting stick and a held button claim once at most',()=>{
 const m=padMark()
 assert.equal(padClaims(m,0,[0,0,0,0]),false,'a pad at rest')
 assert.equal(padClaims(m,0,[.2,-.21,0,0]),false,'drift past the dead zone is not use')
 assert.equal(padClaims(m,0,[.9,0,0,0]),true,'a push')
 assert.equal(padClaims(m,0,[.9,0,0,0]),false,'held where it was');assert.equal(padClaims(m,0,[.8,.1,0,0]),false,'a wobble')
 assert.equal(padClaims(m,0,[.5,0,0,0]),true,'moved on');assert.equal(padClaims(m,0,[0,0,0,0]),false,'coming home is not use')
 assert.equal(padClaims(m,0,[.5,0,0,0]),true,'the same push again, after coming home')
 assert.equal(padClaims(m,1,[.5,0,0,0]),true,'a press');assert.equal(padClaims(m,1,[.5,0,0,0]),false,'held')
 assert.equal(padClaims(m,3,[.5,0,0,0]),true,'a second button');assert.equal(padClaims(m,2,[.5,0,0,0]),false,'a release')
 assert.equal(padClaims(m,3,[.5,0,0,0]),true,'pressed again')
 // The mouse took the device while a stick sat at .3 and a trigger was held: neither takes it back.
 padSettle(m,16,[.3,0,0,.3])
 for(let i=0;i<120;i++)assert.equal(padClaims(m,16,[.3+.04*Math.sin(i),0,0,.3]),false)
 assert.equal(padClaims(m,16,[.3,0,-.7,.3]),true,'the right stick aims')
})
test('device: a pad with two axes, no axes, or values that are not numbers never throws and never claims by them',()=>{
 const m=padMark()
 assert.equal(padClaims(m,0,[.9,.9]),true);assert.equal(padClaims(m,0,[.9,.9]),false)
 assert.equal(padClaims(padMark(),0,undefined),false);assert.equal(padClaims(padMark(),0,null),false)
 assert.equal(padClaims(padMark(),0,[NaN,'x',undefined,null]),false)
 assert.equal(padClaims(padMark(),4,[]),true)
 padSettle(m,0,undefined);assert.deepEqual(m,{bits:0,axes:[0,0,0,0]})
})
