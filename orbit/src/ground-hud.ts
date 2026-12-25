// The ground HUD's moving parts, on the UI kit (docs/abyss/UI_KIT.md, directive F-7).
// The action bar: five kit radials named for the pilot's kit, their waits as the ring, the Wraith's
// blink charges as pips, the Ember's heat as a thin meter, the ultimate's charge as its ring, and
// what the suit is doing as chips (Siege, Veil, held by a grab).
// It reads `state.player` and writes the page; what to show is decided in ground-kit.js
// (hudState), which the tests cover. An element is only written when its value changes, and a
// value that moves goes through the kit's `--ak-value`, never a repaint of a gradient.
import {BITS,MOVES,hudState,hudView,movesFor} from './ground-kit.js'
import {icon} from './ui-kit/icons.js'
import {BOSSES,bossFor,phaseTurns} from '../../server/expedition-sim.js'
import {pilotFor} from './pilots.js'
import {keyLabel,padGlyph,DEFAULT_KEYS,type defaultBinds} from './ground-binds.js'

type Pilot={kit?:string,heavy?:boolean,ready:number[]}
const seconds=(ticks:number)=>(Math.ceil(ticks/3)/10).toFixed(1)
type Binds=ReturnType<typeof defaultBinds>
/** The five moves' actions, in slot order. */
export const SLOT_ACTIONS=['strike','dodge','skill1','skill2','ultimate'] as const
const SVG='http://www.w3.org/2000/svg'
const svg=(tag:string,attrs:Record<string,string|number>)=>{const o=document.createElementNS(SVG,tag);for(const k in attrs)o.setAttribute(k,String(attrs[k]));return o}
/** A pad button as the connected pad draws it (ground-binds.js, padGlyph): Xbox letters, the
 *  PlayStation marks as drawn shapes, a position diamond for any other pad, a lozenge for the rest. */
export function padGlyphEl(family:string,index:number){
 const g=padGlyph(family,index),el=document.createElement('span')
 el.className='pad-glyph'+(g.tone?' pad-glyph--'+g.tone:'');el.setAttribute('role','img');el.setAttribute('aria-label',g.name)
 if(g.shape==='cap'){el.classList.add('pad-glyph--cap');el.textContent=g.text;return el}
 const art=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'})
 if(g.shape==='spot'){
  // Four face buttons by position, this one filled.
  [[12,18.5],[18.5,12],[5.5,12],[12,5.5]].forEach(([x,y],i)=>art.append(svg('circle',{cx:x,cy:y,r:3.6,class:i===g.at?'pad-glyph__on':'pad-glyph__off'})))
 }else{
  art.append(svg('circle',{cx:12,cy:12,r:10.5,class:'pad-glyph__disc'}))
  if(g.shape==='letter'){const t=svg('text',{x:12,y:16.6,'text-anchor':'middle',class:'pad-glyph__text'});t.textContent=g.text;art.append(t)}
  else if(g.shape==='cross')art.append(svg('path',{d:'M7.5 7.5 16.5 16.5M16.5 7.5 7.5 16.5',class:'pad-glyph__mark'}))
  else if(g.shape==='circle')art.append(svg('circle',{cx:12,cy:12,r:5,class:'pad-glyph__mark'}))
  else if(g.shape==='square')art.append(svg('path',{d:'M7.6 7.6H16.4V16.4H7.6Z',class:'pad-glyph__mark'}))
  else art.append(svg('path',{d:'M12 6.6 17.4 15.9H6.6Z',class:'pad-glyph__mark'}))
 }
 el.append(art);return el
}

/** Swap every `<span data-icon="name">` in the page's markup for the kit's drawing of it. */
export function hydrateIcons(root:ParentNode=document){
 for(const el of [...root.querySelectorAll<HTMLElement>('span[data-icon]')])
  el.outerHTML=icon(el.dataset.icon!,{size:Number(el.dataset.size)||24,title:el.dataset.title||''})
}
export function actionBar(){
 const root=document.getElementById('actions')!,states=document.getElementById('states')!
 const buttons=BITS.map(bit=>root.querySelector<HTMLButtonElement>('[data-button="'+bit+'"]')!)
 const icons=buttons.map(b=>b.querySelector('use')!),texts=buttons.map(b=>b.querySelector('span')!)
 const mark=(tag:string,name:string,parent:Element)=>{const o=document.createElement(tag);if(name)o.className=name;parent.append(o);return o}
 // Built once, before play: two charge pips on the first skill, a heat meter under the strike,
 // and the key over each button for a desktop.
 const pips=mark('span','ak-pips',buttons[2]),heat=mark('span','ak-meter ak-meter--thin heat',buttons[0])
 const dots=[mark('span','ak-pip',pips),mark('span','ak-pip',pips)]
 mark('span','ak-meter__fill',heat)
 const keyCaps=buttons.map((b,i)=>{const k=mark('kbd','cap-keys',b);k.textContent=keyLabel(DEFAULT_KEYS[SLOT_ACTIONS[i]][0]);return k})
 const padCaps=buttons.map(b=>mark('kbd','cap-pad',b))
 const guide=document.getElementById('move-guide')!
 let captioned=''
 /** The caption over each button, for the bindings in force and the pad that is connected. Both
  *  sets are in the page; which shows follows `body[data-device]`. Called when a binding or the
  *  device changes, never per frame. */
 function captions(binds:Binds,device:string,family:string){
  const key=JSON.stringify(binds)+family
  if(captioned!==key){
   captioned=key
   SLOT_ACTIONS.forEach((action,i)=>{
    keyCaps[i].textContent=keyLabel(binds.keys[action].find(Boolean)||'')||'—'
    const index=binds.pad[action].find(v=>v>=0)
    padCaps[i].replaceChildren(...(index===undefined?['—']:[padGlyphEl(family,index)]))
   })
   const cap=(text:string)=>{const k=document.createElement('kbd');k.textContent=text;return k}
   const first=(action:keyof Binds['keys'])=>keyLabel(binds.keys[action].find(Boolean)||'')
   const move=[first('up'),first('left'),first('down'),first('right')].filter(Boolean).join(' ')
   const keys=document.createElement('span'),pad=document.createElement('span')
   keys.className='cap-keys';pad.className='cap-pad'
   keys.append(cap(move||'—'),' Move ',cap('Mouse'),' Aim ',cap(first('pause')||'Esc'),' Pause')
   const pause=binds.pad.pause.find(v=>v>=0)
   pad.append(cap('Left stick'),' Move ',cap('Right stick'),' Aim ',pause===undefined?cap('Start'):padGlyphEl(family,pause),' Pause')
   guide.replaceChildren(keys,pad)
  }
  if(document.body.dataset.device!==device)document.body.dataset.device=device
 }
 pips.hidden=heat.hidden=true
 const suit=document.getElementById('suit')!
 const chip=(name:string)=>states.querySelector<HTMLElement>('[data-state="'+name+'"]')!
 const chips={siege:chip('siege'),veil:chip('veil'),ambush:chip('ambush'),rooted:chip('rooted'),overheat:chip('overheat'),guard:chip('guard')}
 const view=hudView(),shown={kit:'',text:['','','','',''],ring:['','','','',''],heat:'',clock:{} as Record<string,string>}
 const flag=(el:Element,name:string,on:boolean)=>{if(el.classList.contains(name)!==on)el.classList.toggle(name,on)}
 const hide=(el:HTMLElement,on:boolean)=>{if(el.hidden!==on)el.hidden=on}
 function setKit(kit:string){
  shown.kit=kit
  document.body.dataset.kit=kit
  suit.textContent=pilotFor(kit).name
  movesFor(kit).forEach((move,i)=>{
   icons[i].setAttribute('href','#m-'+move.icon)
   buttons[i].setAttribute('aria-label',move.name);buttons[i].title=move.name
  })
 }
 function timed(name:keyof typeof chips,ticks:number,label=true){
  const el=chips[name]
  hide(el,!(ticks>0))
  if(!(ticks>0)||!label)return
  const value=seconds(ticks)
  if(shown.clock[name]!==value){shown.clock[name]=value;el.querySelector('b')!.textContent=value}
 }
 // The boss bar's notches. The page sets them for the Relay Keeper and gives every other boss one
 // turn at half; the Marshal and the Matriarch turn twice (the rules' `phaseTurns`), so on their
 // worlds the notches are put where the rules turn, and put back if the page rewrites them.
 const turns=phaseTurns(BOSSES.indexOf(bossFor(Number(new URLSearchParams(location.search).get('stage'))||1)))
 const notches=turns.length&&BOSSES.indexOf(bossFor(Number(new URLSearchParams(location.search).get('stage'))||1))>0?[...document.querySelectorAll<HTMLElement>('#crown .ak-boss__notch')]:[]
 function bossBar(){
  for(const [i,notch] of notches.entries()){
   const on=i<turns.length
   if(notch.hidden===on)notch.hidden=!on
   if(on&&notch.style.getPropertyValue('--at')!==String(turns[i]))notch.style.setProperty('--at',String(turns[i]))
  }
 }
 /** Call once a frame while the fight is on screen. */
 function update(p:Pilot,tick:number){
  bossBar()
  const v=hudState(p,tick,view)
  if(v.kit!==shown.kit)setKit(v.kit)
  for(let i=0;i<5;i++){
   const s=v.slots[i],b=buttons[i]
   if(shown.text[i]!==s.text){shown.text[i]=s.text;texts[i].textContent=s.text}
   // The ring is full when the move is ready; the ultimate's ring is its charge.
   const ring=(i===4?v.ult:1-s.wait).toFixed(2)
   if(shown.ring[i]!==ring){shown.ring[i]=ring;b.style.setProperty('--ak-value',ring)}
   flag(b,'is-cooling',s.cool)
   if(i<4)flag(b,'is-on',s.on)
   else{
    // Ready to fire pulses; an ultimate that is running (Siege, Thousand cuts) stays lit.
    const running=s.on&&(v.siege>0||!!(p as {flurry?:unknown}).flurry)
    flag(b,'is-ready',s.on&&!running);flag(b,'is-on',running)
   }
  }
  hide(pips,v.charges<0)
  if(v.charges>=0)dots.forEach((dot,i)=>flag(dot,'is-on',i<v.charges))
  hide(heat,v.heat<0)
  if(v.heat>=0){
   const level=v.heat.toFixed(2)
   if(shown.heat!==level){shown.heat=level;heat.style.setProperty('--ak-value',level)}
   flag(heat,'is-over',v.overheat)
  }
  timed('siege',v.siege);timed('veil',v.veil);timed('rooted',v.rooted);timed('overheat',v.overheat?Math.max(1,(p as any).overheat-tick):0)
  timed('ambush',v.ambush?1:0,false);timed('guard',v.guard?1:0,false)
  flag(document.body,'rooted',v.rooted>0)
 }
 return {update,captions,
  /** The ultimate's charge, 0 to 1, as last computed (the top-left meter shows the same number). */
  get ult(){return view.ult},get ultReady(){return view.ultReady}}
}

// ---------------------------------------------------------------------------------------------
// First paints. The browser compiles a program for its own rasteriser the first time a kind of
// paint is used (a ring's dashed stroke, a skewed meter, a rounded border, a gradient, a glyph
// run in a new face). Measured in the fight, such a first paint was a frame of 60 to 125 ms spent
// in the browser's GPU process. So every state the HUD and the pause sheet can take is painted
// once before the pilot has control: at its real size and place, at one hundredth opacity (see
// `.is-priming` in planet.css), twice for `hold` frames each, then put back exactly as it was.
// Nothing here touches the simulation or the renderer.
// ---------------------------------------------------------------------------------------------
const frame=()=>new Promise<void>(done=>{
 // A page that is not being drawn gets no animation frames: never wait on one alone.
 const late=setTimeout(done,80)
 requestAnimationFrame(()=>{clearTimeout(late);done()})
})
let faces:Promise<unknown>|null=null
/** The HUD's three faces, asked for once: a face that arrives after play begins repaints every
 *  label. A page warming out of sight calls this early, so the priming has nothing to wait for. */
export function loadFaces(){
 return faces??=Promise.race([Promise.all([document.fonts.load('700 12px "Abyss UI"'),document.fonts.load('400 12px "Abyss UI"'),document.fonts.load('700 12px "Abyss Display"')]),new Promise(r=>setTimeout(r,1500))]).catch(()=>{})
}
let primed=false
/** Paint every HUD state once, out of sight. `hold` is frames per picture. Runs once a page.
 *  The page must be on screen for it to count: a frame its host has hidden is not painted
 *  (planet.ts, `comeOnScreen`, says how a hosted page gets there before it is revealed). */
export async function primeHud(hold=2){
 if(primed)return
 primed=true
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!
 const undo:(()=>void)[]=[]
 const show=(el:HTMLElement,on=true)=>{const was=el.hidden;if(was===!on)return;el.hidden=!on;undo.push(()=>{el.hidden=was})}
 const flag=(el:Element,name:string,on=true)=>{const was=el.classList.contains(name);if(was===on)return;el.classList.toggle(name,on);undo.push(()=>{el.classList.toggle(name,was)})}
 const prop=(el:HTMLElement,name:string,value:string)=>{const was=el.style.getPropertyValue(name);el.style.setProperty(name,value);undo.push(()=>{if(was)el.style.setProperty(name,was);else el.style.removeProperty(name)})}
 const text=(el:Element,value:string)=>{const was=el.textContent;el.textContent=value;undo.push(()=>{el.textContent=was})}
 const attr=(el:Element,name:string,value:string)=>{const was=el.getAttribute(name);el.setAttribute(name,value);undo.push(()=>{if(was===null)el.removeAttribute(name);else el.setAttribute(name,was)})}
 const body=document.body,actions=q('#actions')
 const buttons=BITS.map(bit=>actions.querySelector<HTMLButtonElement>('[data-button="'+bit+'"]')!)
 const sheet=q('#pause-sheet'),leave=q('#leave-sheet'),scrim=q('#scrim')
 const panes=['#pane-moves','#pane-settings','#pane-cargo'].map(s=>q(s))
 const kits=Object.keys(MOVES) as (keyof typeof MOVES)[]
 // Every glyph the HUD prints while it changes: digits and the signs between them.
 const DIGITS=['0123.4 s','56/78%','9−+·×','Ready']
 const toast=document.createElement('div')
 toast.className='ak-toast ak-toast--warning';toast.innerHTML=icon('warning',{size:20})+'<span>Adapting graphics to frame rate 0123456789</span>'
 try{
  // Faces first: a face that arrives after play begins repaints every label.
  await loadFaces()
  // `.is-priming` shows #ui whatever its `hidden` says (planet.css): the attribute stays the page's.
  flag(body,'is-priming')
  q('#toasts').append(toast);undo.push(()=>toast.remove())
  // The film's letterbox is the first thing shown after the loading card: paint it now as well.
  const letter=q('#letter')
  if(letter.hidden){flag(letter,'is-ghost');show(letter)}
  for(const s of ['#crown','#threat','#damage','#lock','#port','#starboard','#bag-shard'])show(q(s))
  for(const el of document.querySelectorAll<HTMLElement>('#states [data-state]'))show(el)
  for(const el of document.querySelectorAll<HTMLElement>('#crown .ak-boss__notch'))show(el)
  for(const el of actions.querySelectorAll<HTMLElement>('.ak-pips,.heat'))show(el)
  prop(q('#lock'),'transform','translate3d('+innerWidth/2+'px,'+innerHeight/2+'px,0)')
  flag(q('#task'),'engaged',false)
  const dots=[...actions.querySelectorAll('.ak-pip')]
  // Five pictures. Between them every element takes each of its states at least once.
  for(let step=0;step<5;step++){
   const mark=undo.length
   const kit=kits[step%kits.length]
   attr(body,'data-kit',kit)
   // The captions over the buttons: the key set and the pad set each get a paint.
   attr(body,'data-device',step%2?'pad':'keys')
   buttons.forEach((b,i)=>{
    const state=(step+i)%5,last=i===4
    attr(b.querySelector('use')!,'href','#m-'+MOVES[kit][i].icon)
    text(b.querySelector('span')!,DIGITS[(step+i)%DIGITS.length])
    prop(b,'--ak-value',String([1,.35,.7,1,.05][state]))
    flag(b,'is-cooling',state===1||state===4)
    flag(b,'is-held',state===2||state===4)
    flag(b,last?'is-ready':'is-on',state===3)
    if(last)flag(b,'is-on',state===0)
   })
   dots.forEach((dot,i)=>flag(dot,'is-on',(step+i)%2===0))
   for(const el of actions.querySelectorAll<HTMLElement>('.heat')){prop(el,'--ak-value',String([.2,.6,1,.4,.9][step]));flag(el,'is-over',step===2)}
   for(const el of document.querySelectorAll('#states b'))text(el,DIGITS[step%DIGITS.length])
   const life=q('#life')
   prop(life,'--ak-value',String([1,.7,.2,.5,.9][step]));prop(life,'--ak-ghost',String([1,.9,.6,.5,.9][step]))
   flag(life,'is-low',step===2);flag(life,'is-recovering',step===3);flag(life,'is-hit',step===1)
   prop(q('#ult'),'--ak-value',String([0,.4,1,.8,.1][step]))
   text(q('#suit'),['Vanguard','Bulwark','Wraith','Ember','Vanguard'][step])
   text(q('#vital'),['120 / 120','87 / 155','9 / 110','64 / 120','33 / 155'][step]);text(q('#ult-value'),['0%','40%','Ready','80%','10%'][step])
   text(q('#goal'),['Clear the landing zone','Board ship · 12 m','Boarding · 2.4 s','Sheet Shard · 38 m','Ship inbound'][step]);text(q('#bag-count'),step+' / 4')
   text(q('#foe'),'Relay Keeper');text(q('#percent'),'Phase '+(1+step%3)+' · '+[100,67,34,12,5][step]+'%')
   const bar=q('#integrity')
   prop(bar,'--ak-value',String([1,.67,.34,.12,.05][step]));prop(bar,'--ak-ghost',String([1,.8,.5,.2,.05][step]))
   flag(q('#threat'),'ak-chip--danger',step%2===1);text(q('#threat-label'),(step%2?'Evade':'Incoming')+' · 1.'+step+' s')
   text(q('#damage'),'−'+(123+step*111))
   flag(q('#lock'),'is-danger',step%2===1)
   flag(body,'hurt',step%2===0);flag(body,'rooted',step===1);flag(body,'left',step===4)
   // The pause sheet with each tab, then the leave question, then neither.
   flag(scrim,'is-open',step<4);flag(sheet,'is-open',step<3);flag(leave,'is-open',step===3)
   panes.forEach((pane,i)=>show(pane,i===Math.min(step,2)))
   flag(toast,'is-leaving',step===4)
   // Twice: first as a change to what is already on the page (tiles repaired in place), then
   // after a blank frame (new tiles). The browser's rasteriser uses a different program for each.
   for(let n=0;n<hold;n++)await frame()
   body.classList.add('is-blank');await frame()
   body.classList.remove('is-blank')
   for(let n=0;n<hold;n++)await frame()
   // Put this picture's changes back before the next, newest first.
   while(undo.length>mark)undo.pop()!()
  }
 }finally{
  body.classList.remove('is-blank')
  while(undo.length)undo.pop()!()
  // Two frames for the browser to finish what was asked of it before the page goes on.
  await frame();await frame()
 }
}
