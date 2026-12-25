import {raceRemaining} from './readouts.js'

// Embedded Abyss race only. Cockpit and track use the same vector signs.
// Coordinates are in a 128px field. Keep the center legible at 24px.
const signs={
 Hyperdrive:{color:'#ffbd56',path:'M25 75 64 30 103 75H82L64 55 46 75ZM37 94 64 64 91 94H71L64 86 57 94Z'},
 EMP:{color:'#ff68cf',path:'M71 21 36 70H57L51 108 92 54H69ZM30 38Q10 64 30 90L38 82Q25 64 38 46ZM98 38Q118 64 98 90L90 82Q103 64 90 46Z'},
 Aegis:{color:'#60fff4',path:'M64 25 99 39 94 74Q88 92 64 105 40 92 34 74L29 39ZM64 40 44 48 48 71Q54 83 64 88 74 83 80 71L84 48ZM64 47 76 53 73 69 64 80Z'},
 Seeker:{color:'#ff8a5c',path:'M64 16 84 58H73V92L64 106 55 92V58H44ZM38 84 51 70V98ZM90 84 77 70V98ZM26 30H40V36H32V44H26ZM102 30H88V36H96V44H102Z'},
 Mine:{color:'#c8ff62',path:'M64 38A26 26 0 1 0 64 90A26 26 0 1 0 64 38ZM64 53A11 11 0 1 1 64 75A11 11 0 1 1 64 53ZM57 33 64 14 71 33ZM57 95 64 114 71 95ZM33 57 14 64 33 71ZM95 57 114 64 95 71Z'}
}
type Item=keyof typeof signs
export function drawInsignia(ctx:CanvasRenderingContext2D,kind:Item){
 const {color,path}=signs[kind]
 const frame=new Path2D('M41 4H87L124 41V87L87 124H41L4 87V41Z')
 const inset=ctx.createLinearGradient(0,0,40,124)
 inset.addColorStop(0,color)
 inset.addColorStop(.38,'#1e2651')
 inset.addColorStop(1,'#03091c')
 ctx.fillStyle=inset
 ctx.fill(frame)
 ctx.strokeStyle=color
 ctx.lineWidth=6
 ctx.stroke(frame)
 ctx.beginPath()
 ctx.moveTo(14,41);ctx.lineTo(43,12);ctx.lineTo(85,12)
 ctx.moveTo(114,87);ctx.lineTo(85,116);ctx.lineTo(43,116)
 ctx.strokeStyle='#fff'
 ctx.lineWidth=3
 ctx.stroke()
 ctx.fillStyle='#fff'
 ctx.fill(new Path2D(path),'evenodd')
}

// The speed dial is a conic gradient with stops at 0, at the needle (twice) and at 250 degrees
// (base.html, #speed:before). With the needle at either end stops coincide, the browser paints the
// gradient with a different shader, and building that shader held its GPU process, and so every
// frame of the race, for 160 to 200 ms: once in each race, when a ship first reached top speed
// (traced: Skia pipeline "SweepGradient4" at --velocity 250deg). Half a degree short of each end is
// a third of a pixel on the 68 px dial and keeps the one shader the dial is first painted with.
export function dialAngle(v:number){
 return Math.min(249.5,Math.max(.5,Math.round(Math.min(1,Math.max(0,v/440||0))*250)))
}
// The bay's fill while an effect runs: 40% of the sign's colour over the bay's dark, the colour
// race-display.css asks for with color-mix(in srgb,var(--item) 40%,#0a1626). Given to the gradient
// as a plain colour: a gradient with a color-mix() stop is painted by a shader of its own (Skia:
// LinearGradient4 with a colour-space step), and building that one held the browser's GPU process
// for 128 ms under the tunnel when the bay's states were primed (traced, qa/v32). With a plain
// colour the bay's other gradients' shader paints it.
export function bayFill(color:string){
 const dark=[0x0a,0x16,0x26]
 return '#'+dark.map((d,i)=>Math.round(.4*parseInt(color.slice(1+2*i,3+2*i),16)+.6*d).toString(16).padStart(2,'0')).join('')
}
function label(id:string,tag:string){
 const node=document.createElement(tag)
 document.getElementById(id)!.append(node)
 return node
}
function put(node:HTMLElement,value:string){
 if(node.textContent!==value)node.textContent=value
}
export function raceDisplay(){
 const button=document.getElementById('item')!
 button.replaceChildren()
 const icon=label('item','canvas') as HTMLCanvasElement
 icon.width=icon.height=128
 icon.setAttribute('aria-hidden','true')
 const title=label('item','span')
 const position=label('place','strong'),field=label('place','small')
 const timer=label('clock','b'),left=label('clock','small')
 const speed=label('speed','strong')
 label('speed','small').textContent=' KM/H'
 const dial=document.getElementById('speed')!
 const meter=document.getElementById('raceLine') as HTMLProgressElement
 meter.setAttribute('aria-label','Race progress')
 let priming=false,pressed=false
 // The first second of a race paints three things the load never showed: GO in the notice's own
 // lettering (the count before it is set larger), the pill that names what is ahead, and the glow
 // of the speed readout under boost. Each is text behind a blur of a size not yet used, and the
 // browser builds what it blurs with on that frame (25 ms frames at the release of the grid).
 // While the bay is primed a copy of each stands where its original does, with the same id so
 // the same rules paint it, after the originals in the page so every lookup still finds those.
 let ahead:HTMLElement[]=[]
 function lookAhead(on:boolean){
  for(const node of ahead)node.remove?.()
  ahead=[]
  const hud=on?document.getElementById('hud'):null
  if(!hud)return
  const copy=(id:string,text:string,name='')=>{
   const node=document.createElement('div')
   node.id=id;node.className=name;node.textContent=text;node.setAttribute('aria-hidden','true')
   ahead.push(node);return node
  }
  const boost=copy('speed','','pushed'),reading=document.createElement('strong'),unit=document.createElement('small')
  reading.textContent='888';unit.textContent=' KM/H';boost.append(reading,unit)
  // Mid-dial: at either end the dial's gradient is another shader (dialAngle, above).
  boost.style.setProperty('--velocity','125deg')
  hud.append(copy('notice','GO'),copy('nextTurn','EXIT · 600 m'),boost)
 }
 return {
  drawInsignia,
  // `charge` 2 is an overcharged item. `active` is the effect now running: its kind, seconds left and full length.
  update(rank:number,count:number,lap:number,laps:number,clock:string,distance:number,length:number,v:number,stored?:Item,charge=1,active?:{kind:string,left:number,span:number}|null){
   put(position,String(rank))
   put(field,' / '+count+(laps>1?'　LAP '+lap+' / '+laps:''))
   put(timer,clock)
   const remaining=raceRemaining(distance,length)
   put(left,(remaining<1000?Math.ceil(remaining)+' M':(remaining/1000).toFixed(1)+' KM')+' LEFT')
   meter.value=1-remaining/length
   put(speed,String(Math.round(v*3.6)))
   dial.style.setProperty('--velocity',dialAngle(v)+'deg')
   if(!priming)bay(stored,charge,active)
  },
  // The first item of a race changed how the bay is painted (a drawn sign, a coloured edge and
  // shadow, an overcharge glow, a progress fill), and each new way made the browser build drawing
  // programs: three flushes of 80 to 95 ms in its GPU process the moment the pilot crossed the
  // first item pad (traced, qa/v31), every race. The load shows each state once behind the tunnel
  // (art.js, raise): `step` 0 to 3 is a held item, the same pressed, overcharged, and an effect
  // running; anything else puts the bay back, and the next update shows the race's own state.
  prime(step:number){
   priming=step>=0&&step<4
   if(priming!==ahead.length>0)lookAhead(priming)
   if(pressed||step===1)button.classList.toggle('held',pressed=step===1)
   if(step===0||step===1)bay('Hyperdrive',1,null)
   else if(step===2)bay('Hyperdrive',2,null)
   else if(step===3)bay(undefined,1,{kind:'Hyperdrive',left:1,span:2})
   else{button.dataset.state='reset';bay(undefined,1,null)}
  }
 }
 function bay(stored:Item|undefined,charge:number,active:{kind:string,left:number,span:number}|null|undefined){
   const item=stored&&Object.hasOwn(signs,stored)?stored:''
   const running=!item&&active&&active.left>0&&Object.hasOwn(signs,active.kind)?active.kind as Item:''
   const shown=item||running,over=item&&charge===2
   // While nothing is held, the bay shows the effect that is running and how long is left.
   put(title,item?item.toUpperCase()+(over?' ×2':''):running?running.toUpperCase()+' '+active!.left.toFixed(1)+' S':'NO ITEM')
   button.style.setProperty('--left',running?String(Math.max(0,Math.min(1,active!.left/active!.span))):'0')
   const key=shown+(over?'+':'')+(running?'~':'')
   if(button.dataset.state===key)return
   button.dataset.state=key
   button.dataset.held=item
   button.dataset.charge=over?'2':item?'1':''
   button.dataset.active=running
   // Over the stylesheet's rule for a running effect (same stops, same picture; see bayFill).
   button.style.background=running?'linear-gradient(90deg,'+bayFill(signs[running].color)+' calc(var(--left,0)*100%),#0a1626e6 0)':''
   icon.hidden=!shown
   if(shown){
    // Painted in memory, as slices.ts CPU_CANVAS does: a sign is drawn once when the bay changes.
    const ctx=icon.getContext('2d',{willReadFrequently:true})!
    ctx.clearRect(0,0,128,128)
    drawInsignia(ctx,shown)
    button.style.setProperty('--item',signs[shown].color)
   }else button.style.removeProperty('--item')
   button.setAttribute('aria-label',item?'Use '+item+(over?', overcharged':''):running?running+' active':'No power-up stored')
 }
}
