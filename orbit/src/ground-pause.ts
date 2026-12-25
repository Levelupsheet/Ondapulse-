// The planet's pause, as one kit sheet (directive V2.0 F-9): Resume first, the pilot's five moves
// with a plain line each, the settings this page has, the cargo carried, and the way out behind a
// question. Presentation only: what pausing does to the rules and to the server is planet.ts's
// business and is unchanged. Keyboard (Esc, Tab, arrows), touch and a controller all drive it;
// the kit traps the focus in the sheet and gives it back when the sheet closes.
import {openSheet,closeSheet,isSheetOpen,bindTabs} from './ui-kit/kit.js'
import {SLOT_NAMES,movesFor} from './ground-kit.js'

const id=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name) as T
const KEYS=['Click','Space','Q','E','R']
const FOCUS='button:not([disabled]),select:not([disabled]),input:not([disabled])'
export type PauseView={
 /** The pilot's kit: which five moves to list. */
 kit:string,
 /** One line under the title: where the expedition stands. */
 mission:string,
 /** Seconds the landing is held for; null when nothing is counting (practice). */
 hold:number|null,
 /** Developer figures (only with ?debug=1), else ''. */
 debug:string,
 /** Fills the cargo list; returns how many rows it wrote. */
 cargo:(host:HTMLElement)=>number,
 cargoNote:string,
 /** Open on this tab. */
 tab?:'moves'|'settings'|'cargo',
 leaveLabel:string,leaveTitle:string,leaveText:string
}
export function pauseSheet(on:{resume:()=>void,leave:()=>void}){
 const sheet=id('pause-sheet'),confirm=id('leave-sheet'),scrim=id('scrim')
 const tabs=id('pause-tabs'),list=id('move-list'),settings=id('settings'),home=settings.parentElement!
 const clock=id('pause-clock'),time=id('pause-time'),yes=id<HTMLButtonElement>('leave-yes')
 let quiet=false,deadline=0,ticker=0,poll=0,view:PauseView|null=null
 bindTabs(tabs)
 const fine=matchMedia('(pointer:fine)')
 function moves(kit:string){
  if(list.dataset.kit===kit+fine.matches)return
  list.dataset.kit=kit+fine.matches
  list.replaceChildren(...movesFor(kit).map((move,i)=>{
   const row=document.createElement('li'),frame=document.createElement('span'),text=document.createElement('span')
   const name=document.createElement('span'),slot=document.createElement('span'),use=document.createElement('span')
   row.className='ak-item';frame.className='ak-frame';text.className='ak-item__text'
   name.className='ak-item__name';slot.className='ak-item__type';use.className='ak-item__use'
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),ref=document.createElementNS('http://www.w3.org/2000/svg','use')
   svg.setAttribute('viewBox','0 0 36 36');svg.setAttribute('aria-hidden','true');ref.setAttribute('href','#m-'+move.icon);svg.append(ref)
   name.textContent=move.name;slot.textContent=SLOT_NAMES[i]+(fine.matches?' · '+KEYS[i]:'');use.textContent=move.use
   frame.append(svg);text.append(name,slot,use);row.append(frame,text)
   return row
  }))
  // How to play, for the hands that are on the game.
  id('pause-how').textContent=fine.matches?'W A S D to move. The mouse aims. Hold a button to keep using a move. Esc pauses.':
   'Left thumb moves. Your pilot faces the nearest hostile. Hold a button to keep using a move. Swipe to look around.'
 }
 function tick(){
  const left=Math.max(0,Math.ceil((deadline-performance.now())/1000))
  const value=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
  if(time.textContent!==value)time.textContent=value
  // Amber for the last twenty seconds (directive F-9).
  clock.classList.toggle('is-warn',left<=20)
 }
 // Close without telling anyone: the caller is moving on (a result, an error, the leave question).
 function shut(el:HTMLElement){quiet=true;try{closeSheet(el)}finally{quiet=false}}
 function ended(){
  clearInterval(ticker);cancelAnimationFrame(poll);ticker=poll=0
  if(!isSheetOpen(sheet)&&!isSheetOpen(confirm)){
   home.append(settings)
   document.body.classList.remove('is-pad')
   // The kit hands the focus back to whatever had it; in play nothing should hold it, or Space
   // and Enter would press that button.
   const at=document.activeElement as HTMLElement|null
   if(at&&at!==document.body)at.blur()
  }
 }
 function select(name:string){id('tab-'+name).click()}
 function show(){
  id('pane-settings').append(settings)
  openSheet(sheet,{scrim,onClose(){ended();if(!quiet)on.resume()}} as any)
  if(!poll)poll=requestAnimationFrame(pad)
  if(view?.hold!=null&&!ticker){tick();ticker=window.setInterval(tick,250)}
 }
 function open(v:PauseView){
  view=v
  moves(v.kit)
  id('pause-mission').textContent=v.mission
  const rate=id('surface-rate');rate.textContent=v.debug;rate.hidden=!v.debug
  clock.hidden=v.hold==null
  if(v.hold!=null)deadline=performance.now()+v.hold*1000
  const count=v.cargo(id('pause-cargo'))
  id('pause-cargo-note').textContent=v.cargoNote
  id('tab-cargo-label').textContent=count?'Cargo · '+count:'Cargo'
  id('leave-label').textContent=v.leaveLabel
  yes.disabled=false;yes.textContent=v.leaveLabel
  select(v.tab||'moves')
  if(isSheetOpen(confirm))shut(confirm)
  show()
 }
 /** Close whichever sheet is open, silently. */
 function close(){
  if(isSheetOpen(sheet))shut(sheet)
  if(isSheetOpen(confirm))shut(confirm)
  ended()
 }
 // The way out asks first. Stay (or Esc, or a tap outside) goes back to the pause sheet.
 id('leave').onclick=()=>{
  if(!view)return
  id('leave-title').textContent=view.leaveTitle;id('leave-text').textContent=view.leaveText
  shut(sheet)
  openSheet(confirm,{scrim,onClose(){if(!quiet)show();else ended()}} as any)
  if(!poll)poll=requestAnimationFrame(pad)
 }
 id('leave-no').onclick=()=>closeSheet(confirm)
 yes.onclick=()=>{
  // The sheet stays up, answered, until the page is taken away or an error replaces it.
  yes.disabled=true;yes.textContent='Leaving…'
  on.leave()
 }
 id('resume').onclick=()=>closeSheet(sheet)

 // A controller. The d-pad or left stick moves the focus, A presses, B or Start goes back; left
 // and right change a tab, a choice or a slider. Read only while a sheet is open.
 let before:boolean[]=[],repeat=0
 const press={up:false,down:false,left:false,right:false}
 function pad(now:number){
  poll=0
  const current=isSheetOpen(sheet)?sheet:isSheetOpen(confirm)?confirm:null
  if(!current)return
  poll=requestAnimationFrame(pad)
  let g:Gamepad|null|undefined
  try{g=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected!==false)}catch{}
  if(!g){before=[];return}
  const b=(i:number)=>!!g!.buttons[i]?.pressed,ax=g.axes[0]||0,ay=g.axes[1]||0
  const held=[b(0),b(1),b(9),b(12)||ay<-.6,b(13)||ay>.6,b(14)||ax<-.6,b(15)||ax>.6]
  // Whatever is down as the sheet opens (the Start that paused) is not a press on the sheet.
  if(!before.length){before=held;return}
  const edge=(i:number)=>held[i]&&!before[i]
  // A held direction repeats, slowly.
  const moving=held[3]||held[4]||held[5]||held[6]
  let again=false
  if(!moving)repeat=0
  else if(!repeat)repeat=now+380
  else if(now>=repeat){repeat=now+130;again=true}
  press.up=edge(3)||again&&held[3];press.down=edge(4)||again&&held[4];press.left=edge(5)||again&&held[5];press.right=edge(6)||again&&held[6]
  const a=edge(0),back=edge(1)||edge(2)
  before=held
  if(!(a||back||press.up||press.down||press.left||press.right))return
  document.body.classList.add('is-pad')
  const items=[...current.querySelectorAll<HTMLElement>(FOCUS)].filter(n=>n.offsetParent!==null&&n.tabIndex!==-1)
  let at=document.activeElement as HTMLElement
  if(back){closeSheet(current);return}
  if(!current.contains(at)||at===current){items[0]?.focus({preventScroll:true});return}
  if(a){at.click();return}
  if(press.left||press.right){
   const step=press.right?1:-1
   if(at.matches('.ak-tab')){
    const all=[...tabs.querySelectorAll<HTMLElement>('.ak-tab')],next=all[(all.indexOf(at)+step+all.length)%all.length]
    next.click();next.focus({preventScroll:true});return
   }
   if(at instanceof HTMLSelectElement){
    const n=Math.min(at.options.length-1,Math.max(0,at.selectedIndex+step))
    if(n!==at.selectedIndex){at.selectedIndex=n;at.dispatchEvent(new Event('change',{bubbles:true}))}
    return
   }
   if(at instanceof HTMLInputElement&&at.type==='range'){
    const from=at.value;if(step>0)at.stepUp();else at.stepDown()
    if(at.value!==from){at.dispatchEvent(new Event('input',{bubbles:true}));at.dispatchEvent(new Event('change',{bubbles:true}))}
    return
   }
  }
  const i=items.indexOf(at),next=items[(i+(press.up||press.left?-1:1)+items.length)%items.length]
  next?.focus({preventScroll:true});next?.scrollIntoView({block:'nearest'})
 }
 // A key or a touch takes over from the controller's focus ring.
 window.addEventListener('pointerdown',()=>document.body.classList.remove('is-pad'),true)
 return {open,close,get isOpen(){return isSheetOpen(sheet)||isSheetOpen(confirm)}}
}
