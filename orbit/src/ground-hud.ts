// The ground HUD's moving parts, on the UI kit (docs/abyss/UI_KIT.md, directive F-7).
// The action bar: five kit radials named for the pilot's kit, their waits as the ring, the Wraith's
// blink charges as pips, the Ember's heat as a thin meter, the ultimate's charge as its ring, and
// what the suit is doing as chips (Siege, Veil, held by a grab).
// It reads `state.player` and writes the page; what to show is decided in ground-kit.js
// (hudState), which the tests cover. An element is only written when its value changes, and a
// value that moves goes through the kit's `--ak-value`, never a repaint of a gradient.
import {BITS,MOVES,hudState,hudView,movesFor} from './ground-kit.js'
import {icon} from './ui-kit/icons.js'
import {pilotFor} from './pilots.js'

type Pilot={kit?:string,heavy?:boolean,ready:number[]}
const seconds=(ticks:number)=>(Math.ceil(ticks/3)/10).toFixed(1)
/** The keys printed over the five buttons on a desktop, in slot order. */
const BINDINGS=['Click','Space','Q','E','R']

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
 buttons.forEach((b,i)=>{mark('kbd','',b).textContent=BINDINGS[i]})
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
 /** Call once a frame while the fight is on screen. */
 function update(p:Pilot,tick:number){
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
 return {update,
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
