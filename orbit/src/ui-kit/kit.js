// SheeTy Abyss UI kit · the small amount of behaviour the components need.
// No dependencies, no globals, no inline style in markup: run-time values go through the CSSOM,
// which the hub's CSP allows. Presentation only; nothing here decides a game outcome.
import {icon} from './icons.js'

const clamp01=v=>Math.min(1,Math.max(0,Number(v)||0))

// Sets a meter, boss bar or radial ring. value and ghost are 0 to 1.
export function setValue(el,value,ghost){
 if(!el)return
 el.style.setProperty('--ak-value',String(clamp01(value)))
 if(ghost!==undefined)el.style.setProperty('--ak-ghost',String(clamp01(ghost)))
}

// Reads data-ak-value / data-ak-ghost under root once, and keeps sliders' fill in step with their thumb.
export function hydrate(root=document){
 for(const el of root.querySelectorAll('[data-ak-value]'))setValue(el,el.dataset.akValue,el.dataset.akGhost)
 for(const el of root.querySelectorAll('input.ak-slider')){
  const sync=()=>{const min=Number(el.min)||0,max=el.max===''?100:Number(el.max);setValue(el,max>min?(Number(el.value)-min)/(max-min):0)}
  if(!el.dataset.akBound){el.dataset.akBound='1';el.addEventListener('input',sync)}
  sync()
 }
}

// Markup for an icon with a cooldown ring, optional level pips and optional charge count.
// value: ring fill 0 to 1 (1 = ready). level/max: pips. count: stored charges. label: accessible name.
export function radial(name,{value=1,level=0,max=0,count=null,label='',tone='',size='',button=false}={}){
 const v=clamp01(value),tag=button?'button':'span'
 const pips=max>0?'<span class="ak-pips ak-radial__pips" aria-hidden="true">'+Array.from({length:max},(_,i)=>'<span class="ak-pip'+(i<level?' is-on':'')+'"></span>').join('')+'</span>':''
 const said=label?label+(max>0?', level '+level+' of '+max:'')+(count!==null?', '+count+' stored':'')+(v<1?', recharging':''):''
 return '<'+tag+(button?' type="button"':'')+' class="ak-radial'+(tone?' ak-radial--'+tone:'')+(size?' ak-radial--'+size:'')+(v<1?' is-cooling':'')+'" data-ak-value="'+v+'"'+(said?(button?'':' role="img"')+' aria-label="'+said.replace(/"/g,'&quot;')+'"':' aria-hidden="true"')+'>'
  +'<svg class="ak-radial__ring" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="ak-radial__track" cx="22" cy="22" r="19.5"/><circle class="ak-radial__fill" cx="22" cy="22" r="19.5" pathLength="100"/></svg>'
  +icon(name,{size:size==='xl'?32:size==='lg'?26:22})
  +pips+(count!==null?'<span class="ak-radial__count" aria-hidden="true">'+Number(count)+'</span>':'')
  +'</'+tag+'>'
}

const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
const open=new Map()

// The one way a sheet opens. Returns a function that closes it.
// scrim: an .ak-scrim element shown behind the sheet. onClose runs after the close starts.
// dismissable: Escape and a tap on the scrim close it (false for a confirm that needs an answer).
export function openSheet(sheet,{scrim=null,onClose=null,dismissable=true,focus=true}={}){
 if(!sheet||open.has(sheet))return()=>closeSheet(sheet)
 const returnTo=sheet.ownerDocument.activeElement
 const keys=e=>{
  if(e.key==='Escape'&&dismissable){e.preventDefault();closeSheet(sheet);return}
  if(e.key!=='Tab')return
  const items=[...sheet.querySelectorAll(FOCUSABLE)].filter(n=>n.offsetParent!==null||n===sheet.ownerDocument.activeElement)
  if(!items.length){e.preventDefault();return}
  const first=items[0],last=items[items.length-1],at=sheet.ownerDocument.activeElement
  if(e.shiftKey&&(at===first||!sheet.contains(at))){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&(at===last||!sheet.contains(at))){e.preventDefault();first.focus()}
 }
 const tap=()=>{if(dismissable)closeSheet(sheet)}
 open.set(sheet,{scrim,onClose,returnTo,keys,tap})
 sheet.setAttribute('role',sheet.getAttribute('role')||'dialog')
 sheet.setAttribute('aria-modal','true')
 sheet.removeAttribute('inert')
 sheet.classList.add('is-open')
 if(scrim){scrim.classList.add('is-open');scrim.addEventListener('click',tap)}
 sheet.ownerDocument.addEventListener('keydown',keys,true)
 if(focus){
  const target=sheet.querySelector('[data-ak-autofocus]')||sheet.querySelector(FOCUSABLE)||sheet
  if(target===sheet&&!sheet.hasAttribute('tabindex'))sheet.setAttribute('tabindex','-1')
  // preventScroll keeps a fixed game screen from jumping; focusVisible stays the browser's call,
  // so a sheet opened by touch shows no ring.
  target.focus({preventScroll:true})
 }
 return()=>closeSheet(sheet)
}

export function closeSheet(sheet){
 const state=open.get(sheet)
 if(!state)return false
 open.delete(sheet)
 sheet.classList.remove('is-open')
 sheet.setAttribute('inert','')
 sheet.ownerDocument.removeEventListener('keydown',state.keys,true)
 if(state.scrim){state.scrim.removeEventListener('click',state.tap);if(![...open.values()].some(s=>s.scrim===state.scrim))state.scrim.classList.remove('is-open')}
 if(state.returnTo&&typeof state.returnTo.focus==='function'&&state.returnTo.isConnected)state.returnTo.focus({preventScroll:true})
 if(state.onClose)state.onClose()
 return true
}

export const isSheetOpen=sheet=>open.has(sheet)

// Tabs: wires a .ak-tabs list whose .ak-tab buttons name their panel with aria-controls. Arrow keys move.
export function bindTabs(list){
 const tabs=[...list.querySelectorAll('.ak-tab')]
 const select=tab=>{
  for(const t of tabs){
   const on=t===tab,panel=t.getAttribute('aria-controls')&&list.ownerDocument.getElementById(t.getAttribute('aria-controls'))
   t.setAttribute('aria-selected',on?'true':'false');t.tabIndex=on?0:-1
   if(panel)panel.hidden=!on
  }
 }
 list.addEventListener('click',e=>{const t=e.target.closest('.ak-tab');if(t&&list.contains(t))select(t)})
 list.addEventListener('keydown',e=>{
  const i=tabs.indexOf(list.ownerDocument.activeElement);if(i<0)return
  const j=e.key==='ArrowRight'?(i+1)%tabs.length:e.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:-1
  if(j<0)return
  e.preventDefault();tabs[j].focus();select(tabs[j])
 })
 select(tabs.find(t=>t.getAttribute('aria-selected')==='true')||tabs[0])
}

// One toast queue: one line at a time, same-kind messages merged, silent while held (warp, cinematics).
export function toastQueue(container,{life=2400}={}){
 const pending=[];let showing=null,held=false,timer=0
 const next=()=>{
  if(showing||held||!pending.length)return
  const t=pending.shift(),el=container.ownerDocument.createElement('div')
  el.className='ak-toast'+(t.tone?' ak-toast--'+t.tone:'')
  el.setAttribute('role','status')
  el.innerHTML=(t.icon?icon(t.icon,{size:20}):'')+'<span></span>'
  el.lastElementChild.textContent=t.text
  if(t.detail){const d=container.ownerDocument.createElement('span');d.className='ak-toast__detail';d.textContent=t.detail;el.append(d)}
  container.append(el);showing={el,kind:t.kind}
  timer=setTimeout(()=>{el.classList.add('is-leaving');setTimeout(()=>{el.remove();showing=null;next()},140)},life)
 }
 return{
  push(t){
   const kind=t.kind||t.text
   const same=pending.find(p=>p.kind===kind)
   if(same){Object.assign(same,t,{kind});return}
   if(showing&&showing.kind===kind&&!t.detail)return
   pending.push({...t,kind});next()
  },
  hold(on){held=!!on;if(held){pending.length=0}else next()},
  clear(){pending.length=0;clearTimeout(timer);if(showing){showing.el.remove();showing=null}}
 }
}
