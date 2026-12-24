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
   dial.style.setProperty('--velocity',Math.round(Math.min(1,Math.max(0,v/440))*250)+'deg')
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
   icon.hidden=!shown
   if(shown){
    const ctx=icon.getContext('2d')!
    ctx.clearRect(0,0,128,128)
    drawInsignia(ctx,shown)
    button.style.setProperty('--item',signs[shown].color)
   }else button.style.removeProperty('--item')
   button.setAttribute('aria-label',item?'Use '+item+(over?', overcharged':''):running?running+' active':'No power-up stored')
  }
 }
}
