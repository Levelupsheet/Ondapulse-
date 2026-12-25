// The controls page of the pause sheet (directive V2.0 J-2, J-5): the layout for the keyboard and
// mouse and for a controller, drawn; every action with the controls bound to it; and rebinding.
// Presentation only. What is bound is data (ground-binds.js, tested); this file draws it, listens
// for the next key or button when a slot is chosen, and hands the new set to the page, which
// stores it and gives it to the input layer. The rules never see a binding.
import {ACTIONS,PAD_ACTIONS,ACTION_NAMES,FIXED,defaultBinds,rebind,unbound,keyLabel,padGlyph,padFamily} from './ground-binds.js'
import {movesFor} from './ground-kit.js'
import {padGlyphEl,SLOT_ACTIONS} from './ground-hud'

type Binds=ReturnType<typeof defaultBinds>
type Scheme='keys'|'pad'
const id=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name) as T
const el=(tag:string,name='',text='')=>{const o=document.createElement(tag);if(name)o.className=name;if(text)o.textContent=text;return o}
const SVG='http://www.w3.org/2000/svg'
// The keys the picture shows: the left of a keyboard, where a hand rests, and the arrows.
const ROWS=[
 ['Escape','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0'],
 ['Tab','KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP'],
 ['CapsLock','KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL','Enter'],
 ['ShiftLeft','KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM','Comma','Period','ShiftRight'],
 ['ControlLeft','AltLeft','Space','ArrowLeft','ArrowUp','ArrowDown','ArrowRight']]
const SHORT:Record<string,string>={ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',AltLeft:'Alt'}
// How an action is grouped in the picture's colours and its legend.
const GROUP:Record<string,string>={up:'move',down:'move',left:'move',right:'move',strike:'strike',dodge:'dodge',skill1:'skill1',skill2:'skill2',ultimate:'ultimate',turnLeft:'view',turnRight:'view',north:'view',pause:'pause'}
const LEGEND:[string,string][]=[['move','Move'],['strike','Strike'],['dodge','Dodge'],['skill1','Skill one'],['skill2','Skill two'],['ultimate','Ultimate'],['view','View'],['pause','Pause']]
const FAMILY:Record<string,string>={xbox:'Xbox controller',playstation:'PlayStation controller',generic:'Controller'}

export function controlsPage(on:{change:(binds:Binds)=>void}){
 const list=id('bind-list'),note=id('bind-note'),keysMap=id('ctl-keys'),legend=id('ctl-legend')
 const padMap=document.getElementById('ctl-pad') as unknown as SVGSVGElement,faces=document.getElementById('ctl-faces') as unknown as SVGGElement
 const radios=[...id('ctl-device').querySelectorAll<HTMLInputElement>('input')]
 let binds=defaultBinds(),scheme:Scheme='keys',family='generic',kit='vanguard'
 let listening:{scheme:Scheme,action:string,slot:number}|null=null,swallow=false,drawnFaces=''
 // The keyboard and the mouse, built once.
 const caps=new Map<string,HTMLElement>()
 const board=el('div','ctl-board')
 for(const row of ROWS)for(const code of row){
  const cap=el('span','ctl-key'+(code==='Space'?' ctl-key--space':''),SHORT[code]||keyLabel(code))
  caps.set(code,cap);board.append(cap)
 }
 const mouse=el('div','ctl-mouse')
 for(const [code,name] of [['Mouse0','L'],['Mouse1',''],['Mouse2','R']] as const){const part=el('span','ctl-key ctl-mouse__'+(code==='Mouse1'?'wheel':'button'),name);caps.set(code,part);mouse.append(part)}
 mouse.append(el('span','ctl-mouse__body','Aim'))
 keysMap.append(board,mouse)
 for(const [group,name] of LEGEND){const chip=el('span','ctl-chip',name);chip.dataset.act=group;legend.append(chip)}
 const name=(action:string)=>{
  const i=(SLOT_ACTIONS as readonly string[]).indexOf(action)
  return ACTION_NAMES[action as keyof typeof ACTION_NAMES]+(i>=0?' · '+movesFor(kit)[i].short:'')
 }
 function picture(){
  keysMap.hidden=scheme!=='keys';padMap.toggleAttribute('hidden',scheme!=='pad')
  for(const chip of legend.children)(chip as HTMLElement).hidden=scheme==='pad'&&(chip as HTMLElement).dataset.act==='move'
  if(scheme==='keys'){
   for(const cap of caps.values())delete cap.dataset.act
   for(const action of ACTIONS)for(const code of binds.keys[action as keyof Binds['keys']]){const cap=caps.get(code);if(cap)cap.dataset.act=GROUP[action]}
   return
  }
  for(const part of padMap.querySelectorAll<SVGElement>('[data-pad]'))delete part.dataset.act
  for(const action of PAD_ACTIONS)for(const index of binds.pad[action as keyof Binds['pad']]){
   const part=padMap.querySelector<SVGElement>('[data-pad="'+index+'"]');if(part)part.dataset.act=GROUP[action]
  }
  // The marks on the four face buttons, as this family of pad prints them.
  if(drawnFaces!==family){
   drawnFaces=family
   faces.replaceChildren()
   const at=[[240,106],[261,85],[219,85],[240,64]]
   for(let i=0;i<4;i++){
    const g=padGlyph(family,i),[x,y]=at[i]
    const mark=document.createElementNS(SVG,g.shape==='letter'?'text':g.shape==='circle'?'circle':'path')
    if(g.shape==='letter'){mark.setAttribute('x',String(x));mark.setAttribute('y',String(y+3.6));mark.setAttribute('text-anchor','middle');mark.textContent=g.text}
    else if(g.shape==='circle'){mark.setAttribute('cx',String(x));mark.setAttribute('cy',String(y));mark.setAttribute('r','4.6')}
    else if(g.shape==='cross')mark.setAttribute('d','M'+(x-4)+' '+(y-4)+'l8 8m0-8l-8 8')
    else if(g.shape==='square')mark.setAttribute('d','M'+(x-4)+' '+(y-4)+'h8v8h-8Z')
    else if(g.shape==='triangle')mark.setAttribute('d','M'+x+' '+(y-5)+'l5 8.6h-10Z')
    else continue
    mark.setAttribute('class','ctl-face');faces.append(mark)
   }
  }
 }
 function slot(action:string,index:number){
  const b=el('button','ak-btn ak-btn--sm bind-slot') as HTMLButtonElement
  b.type='button';b.dataset.action=action;b.dataset.slot=String(index)
  const value=(binds[scheme] as Record<string,(string|number)[]>)[action][index],empty=scheme==='keys'?'':-1
  const on=listening&&listening.scheme===scheme&&listening.action===action&&listening.slot===index
  if(on){b.classList.add('is-listening');b.textContent=scheme==='keys'?'Press a key…':'Press a button…'}
  else if(value===empty){b.textContent='—';b.classList.add('is-empty')}
  else if(scheme==='keys')b.textContent=keyLabel(value as string)
  else b.append(padGlyphEl(family,value as number))
  const what=value===empty?'nothing':scheme==='keys'?keyLabel(value as string):padGlyph(family,value as number).name
  // Esc and Start always pause: shown, not changed.
  if(value===FIXED[scheme]&&action==='pause'){b.disabled=true;b.classList.add('is-fixed');b.setAttribute('aria-label',ACTION_NAMES.pause+': '+what+', always')}
  else b.setAttribute('aria-label',name(action)+', control '+(index+1)+': '+what+'. Press to change')
  return b
 }
 function rows(){
  const actions=scheme==='keys'?ACTIONS:PAD_ACTIONS,none=unbound(binds,scheme)
  const out:HTMLElement[]=[]
  if(scheme==='pad')for(const [what,stick] of [['Move','Left stick'],['Aim','Right stick']]){
   const row=el('li','ak-item bind-row'),label=el('span','ak-item__name',what),fixed=el('span','bind-slots')
   fixed.append(el('span','ak-label',stick));row.append(label,fixed);out.push(row)
  }
  for(const action of actions){
   const row=el('li','ak-item bind-row'+(none.includes(action)?' is-unbound':'')),label=el('span','ak-item__name',name(action)),slots=el('span','bind-slots')
   row.dataset.act=GROUP[action]
   slots.append(slot(action,0),slot(action,1));row.append(label,slots);out.push(row)
  }
  list.replaceChildren(...out)
  if(!listening){
   const names=none.map(a=>ACTION_NAMES[a as keyof typeof ACTION_NAMES])
   note.classList.toggle('is-warn',names.length>0)
   note.textContent=names.length?names.join(', ')+(names.length>1?' have':' has')+' no '+(scheme==='keys'?'key':'button')+'. Choose one before you resume.':
    scheme==='keys'?'Choose a control, then press the key or mouse button to use. Esc cancels, Backspace clears. Esc always pauses.':
    'Choose a control, then press the button to use. '+padGlyph(family,FIXED.pad).name+' cancels and always pauses. The left stick moves and the right stick aims.'
  }
 }
 function render(focus?:{action:string,slot:number}){
  id('ctl-pad-name').textContent=FAMILY[family]||FAMILY.generic
  for(const radio of radios)radio.checked=radio.value===scheme
  picture();rows()
  if(focus)list.querySelector<HTMLElement>('[data-action="'+focus.action+'"][data-slot="'+focus.slot+'"]')?.focus({preventScroll:true})
 }
 function stop(){
  if(!listening)return
  const was=listening;listening=null;padWas=null
  render(was)
 }
 function apply(code:string|number){
  if(!listening)return
  const {scheme:s,action,slot:index}=listening,next=rebind(binds,s,action,index,code)
  listening=null;padWas=null
  if(next!==binds){binds=next;on.change(binds)}
  render({action,slot:index})
  if(next===binds&&code===FIXED[s]){note.classList.add('is-warn');note.textContent=(s==='keys'?'Esc':padGlyph(family,FIXED.pad).name)+' always pauses and stays there.'}
 }
 list.addEventListener('click',e=>{
  const b=(e.target as HTMLElement).closest<HTMLButtonElement>('.bind-slot')
  if(!b||b.disabled)return
  listening={scheme,action:b.dataset.action!,slot:Number(b.dataset.slot)};padWas=null
  note.classList.remove('is-warn')
  note.textContent='Waiting for '+name(listening.action)+(scheme==='keys'?': press a key or a mouse button. Esc cancels, Backspace clears.':': press a button. '+padGlyph(family,FIXED.pad).name+' cancels.')
  render(listening)
 })
 for(const radio of radios)radio.addEventListener('change',()=>{if(!radio.checked)return;listening=null;scheme=radio.value as Scheme;render()})
 id('bind-reset').onclick=()=>{
  listening=null
  const fresh=defaultBinds()
  // Only the scheme on the page goes back; the other one is left as it is.
  binds=scheme==='keys'?{keys:fresh.keys,pad:binds.pad}:{keys:binds.keys,pad:fresh.pad}
  on.change(binds);render()
 }
 // While a slot waits, the next key or mouse button is the answer and reaches nothing else: not
 // the sheet (Esc would close it), not the button under the cursor.
 window.addEventListener('keydown',e=>{
  if(!listening)return
  e.preventDefault();e.stopImmediatePropagation()
  if(e.repeat)return
  if(e.code==='Escape'||listening.scheme!=='keys'){if(e.code==='Escape')stop();return}
  apply(e.code==='Backspace'||e.code==='Delete'?'':e.code)
 },true)
 window.addEventListener('pointerdown',e=>{
  // The click that a captured press turns into belongs to that press alone.
  swallow=false
  if(!listening)return
  if(listening.scheme==='keys'&&e.pointerType==='mouse'){
   e.preventDefault();e.stopImmediatePropagation();swallow=true
   apply('Mouse'+e.button)
  }else if(!(e.target as HTMLElement).closest?.('.bind-slot'))stop()
 },true)
 for(const kind of ['click','auxclick','contextmenu'] as const)window.addEventListener(kind,e=>{
  if(swallow){swallow=false;e.preventDefault();e.stopImmediatePropagation()}
 },true)
 // A controller: while a slot waits, the next button that goes down is the answer.
 let padWas:boolean[]|null=null
 function padFrame(g:Gamepad|null|undefined){
  if(!listening||listening.scheme!=='pad')return false
  if(!g){padWas=null;return true}
  const now=Array.from(g.buttons,b=>b.pressed||b.value>.5)
  // Whatever is down as the slot starts to wait (the A that chose it) is not the answer.
  if(!padWas){padWas=now;return true}
  const pressed=now.findIndex((down,i)=>down&&!padWas![i]&&i<=16)
  padWas=now
  if(pressed<0)return true
  if(pressed===FIXED.pad&&listening.action!=='pause')stop()
  else apply(pressed)
  return true
 }
 return {
  /** Show the page for these bindings; `device` chooses which scheme is on top. */
  open(v:{binds:Binds,device:string,family:string,kit:string}){
   binds=v.binds;kit=v.kit;listening=null;padWas=null
   let connected:Gamepad|null|undefined
   try{connected=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected!==false)}catch{}
   family=connected?padFamily(connected.id):v.family
   scheme=v.device==='pad'?'pad':'keys'
   render()
  },
  /** The sheet closed, or moved on: stop waiting for a key. */
  cancel(){if(listening){listening=null;padWas=null;rows()}},
  padFrame,
  get listening(){return !!listening}
 }
}
