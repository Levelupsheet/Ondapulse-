// The action bar: five buttons named for the pilot's kit, their waits, the Wraith's blink charges,
// the Ember's heat, the ultimate's meter and what the suit is doing (Siege, Veil, held by a grab).
// It reads `state.player` and writes the page; what to show is decided in ground-kit.js
// (hudState), which the tests cover. An element is only written when its value changes.
import {BITS,hudState,hudView,movesFor} from './ground-kit.js'

type Pilot={kit?:string,heavy?:boolean,ready:number[]}
const seconds=(ticks:number)=>(Math.ceil(ticks/3)/10).toFixed(1)
export function actionBar(){
 const root=document.getElementById('actions')!,states=document.getElementById('states')!
 const buttons=BITS.map(bit=>root.querySelector<HTMLButtonElement>('[data-button="'+bit+'"]')!)
 const icons=buttons.map(b=>b.querySelector('use')!),texts=buttons.map(b=>b.querySelector('span')!)
 const mark=(tag:string,name:string,parent:Element)=>{const o=document.createElement(tag);if(name)o.className=name;parent.append(o);return o}
 // Built once, before play: two charge pips on the first skill, a heat bar under the strike.
 const pips=mark('b','pips',buttons[2]),heat=mark('b','heat',buttons[0])
 const dots=[mark('u','',pips),mark('u','',pips)]
 mark('u','',heat)
 pips.hidden=heat.hidden=true
 const chip=(name:string)=>states.querySelector<HTMLElement>('[data-state="'+name+'"]')!
 const chips={siege:chip('siege'),veil:chip('veil'),ambush:chip('ambush'),rooted:chip('rooted'),overheat:chip('overheat'),guard:chip('guard')}
 const view=hudView(),shown={kit:'',text:['','','','',''],wait:['','','','',''],charge:'',heat:'',clock:{} as Record<string,string>}
 const flag=(el:Element,name:string,on:boolean)=>{if(el.classList.contains(name)!==on)el.classList.toggle(name,on)}
 const hide=(el:HTMLElement,on:boolean)=>{if(el.hidden!==on)el.hidden=on}
 function setKit(kit:string){
  shown.kit=kit
  document.body.dataset.kit=kit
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
   const wait=Math.round(100*s.wait)+'%'
   if(i<4&&shown.wait[i]!==wait){shown.wait[i]=wait;b.style.setProperty('--wait',wait)}
   flag(b,'cool',s.cool);flag(b,i===4?'ready':'on',s.on)
  }
  const charge=Math.round(100*v.ult)+'%'
  if(shown.charge!==charge){shown.charge=charge;buttons[4].style.setProperty('--charge',charge)}
  hide(pips,v.charges<0)
  if(v.charges>=0)dots.forEach((dot,i)=>flag(dot,'full',i<v.charges))
  hide(heat,v.heat<0)
  if(v.heat>=0){
   const level=Math.round(100*v.heat)+'%'
   if(shown.heat!==level){shown.heat=level;heat.style.setProperty('--heat',level)}
   flag(heat,'over',v.overheat)
  }
  timed('siege',v.siege);timed('veil',v.veil);timed('rooted',v.rooted);timed('overheat',v.overheat?Math.max(1,(p as any).overheat-tick):0)
  timed('ambush',v.ambush?1:0,false);timed('guard',v.guard?1:0,false)
  flag(document.body,'rooted',v.rooted>0)
 }
 return {update}
}
