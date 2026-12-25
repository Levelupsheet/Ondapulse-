// The cursor reticle on the ground (directive V2.0 J-2): where the mouse points, how far the strike
// reaches, which hostile an aimed button will act on, and the shape each ground-targeted move
// that is ready would take if pressed now. What to draw and where is ground-aim.js (pure, tested
// against the rules); this file only owns the meshes. Every mesh and material for all four kits
// is made here, once, when the world is built: a frame moves and shows them, and creates nothing.
import * as T from 'three/webgpu'
import {reticleShapes,aimTarget,placeShape,shapeReady,bodyRadius} from './ground-aim.js'
import {PILOT_COLOURS} from './ground-kit.js'
import {PILOT_IDS} from '../../server/expedition-sim.js'

/** What the page knows about the aim this frame: the heading the rules will be sent (radians, 0
 *  along +z) and, for a mouse, the point on the ground under the cursor. */
export type AimView={heading:number,point:{x:number,z:number}|null}
type Pilot={x:number,z:number,hp:number,kit?:string,ready:number[],stage?:number}
type Scene={player:Pilot,enemies:ArrayLike<{x:number,z:number,type:string,hp:number,cloak?:number}>,tick:number,phase:string}
type Shape={slot:number,move:string,type:string,r?:number,range?:number,length?:number,width?:number,ahead?:number,reach?:number,half?:number}

// Skill one, skill two and the ultimate, in the colours their buttons carry on the action bar.
const SLOT_COLOUR:Record<number,number>={2:0xae96ff,3:0x8cf07a,4:0xffc94a}
const Y=.12
export function groundReticle(parent:T.Object3D){
 const root=new T.Group();root.name='Reticle';root.visible=false;parent.add(root)
 const paints=new Map<string,T.MeshBasicMaterial>()
 const paint=(colour:number,opacity:number)=>{
  const key=colour+'/'+opacity
  let m=paints.get(key)
  if(!m){m=new T.MeshBasicMaterial({color:colour,transparent:true,opacity,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide});m.name='Reticle';paints.set(key,m)}
  return m
 }
 // Every piece is drawn flat on the ground with +z as "ahead", so a turn about y is the heading.
 const flat=(geo:T.BufferGeometry)=>geo.rotateX(Math.PI/2)
 const piece=(host:T.Object3D,geo:T.BufferGeometry,material:T.Material,order=2)=>{
  const mesh=new T.Mesh(flat(geo),material);mesh.renderOrder=order;mesh.visible=false;host.add(mesh);return mesh
 }
 const arc=(radius:number,width:number,half:number)=>new T.RingGeometry(radius-width,radius,Math.max(12,Math.ceil(half*60)),1,Math.PI/2-half,2*half)
 // A rectangle's outline `w` across and `l` along, as one mesh with a hole in it.
 const outline=(w:number,l:number,line:number)=>{
  const s=new T.Shape().moveTo(-w/2,-l/2).lineTo(w/2,-l/2).lineTo(w/2,l/2).lineTo(-w/2,l/2).closePath()
  const a=Math.max(.01,w/2-line),b=Math.max(.01,l/2-line)
  s.holes.push(new T.Path().moveTo(-a,-b).lineTo(-a,b).lineTo(a,b).lineTo(a,-b).closePath())
  return new T.ShapeGeometry(s)
 }
 // The cursor, the line to it and the ring under the hostile an aimed button will act on.
 const ice=0xdffcff
 const cursor=new T.Group();root.add(cursor)
 piece(cursor,new T.RingGeometry(.33,.42,40),paint(ice,.9),3).visible=true
 piece(cursor,new T.CircleGeometry(.07,12),paint(ice,.9),3).visible=true
 for(let i=0;i<4;i++){const tick=piece(cursor,new T.PlaneGeometry(.06,.22),paint(ice,.9),3);tick.visible=true;tick.position.set(Math.sin(i*Math.PI/2)*.56,0,Math.cos(i*Math.PI/2)*.56);tick.rotation.y=i*Math.PI/2}
 const line=piece(root,new T.PlaneGeometry(.05,1).translate(0,.5,0),paint(ice,.22))
 const lockOn=piece(root,new T.RingGeometry(.9,1,48),paint(0xff5a6e,.85),3)
 type Part={shape:Shape,edge:T.Mesh,fill:T.Mesh|null}
 type Kit={group:T.Group,reach:T.Mesh,close:T.Mesh|null,parts:Part[]}
 const kits=new Map<string,Kit>()
 for(const id of PILOT_IDS){
  const spec=reticleShapes(id),tone=(PILOT_COLOURS as unknown as Record<string,readonly number[]>)[id][0]
  // The strike's cone: an arc at the range an aimed strike finds a hostile, and a second where
  // the strike changes up close (blade, bash, flamethrower).
  const group=new T.Group();group.visible=false;root.add(group)
  const reach=piece(group,arc(spec.strike.reach,.09,spec.strike.half),paint(tone,.55));reach.visible=true
  const close=spec.strike.close?piece(group,arc(spec.strike.close,.06,spec.strike.half),paint(tone,.75)):null
  if(close)close.visible=true
  const parts:Part[]=[]
  for(const shape of spec.shapes as readonly Shape[]){
   const colour=SLOT_COLOUR[shape.slot],edge=paint(colour,.9),wash=paint(colour,.07)
   let part:Part
   if(shape.type==='disc')part={shape,edge:piece(root,new T.RingGeometry(shape.r!-.1,shape.r!,56),edge),fill:piece(root,new T.CircleGeometry(shape.r!-.1,40),wash,1)}
   else if(shape.type==='bar')part={shape,edge:piece(root,outline(shape.length!,Math.max(.4,shape.width!),.09),edge),fill:piece(root,new T.PlaneGeometry(shape.length!,Math.max(.4,shape.width!)),wash,1)}
   else if(shape.type==='beam')part={shape,edge:piece(root,outline(shape.width!,shape.length!,.09),edge),fill:piece(root,new T.PlaneGeometry(shape.width!,shape.length!),wash,1)}
   else if(shape.type==='cone')part={shape,edge:piece(root,arc(shape.reach!,.1,shape.half!),edge),fill:piece(root,new T.CircleGeometry(shape.reach!-.1,24,Math.PI/2-shape.half!,2*shape.half!),wash,1)}
   // Blink: a diamond where the pilot will stand.
   else part={shape,edge:piece(root,new T.RingGeometry(.42,.6,4),edge,3),fill:null}
   parts.push(part)
  }
  kits.set(id,{group,reach,close,parts})
 }
 const hit={foe:null as any,near:Infinity},spot={on:false,x:0,z:0,yaw:0}
 let shown:Kit|null=null
 function hide(kit:Kit){kit.group.visible=false;for(const part of kit.parts){part.edge.visible=false;if(part.fill)part.fill.visible=false}}
 /** Once a frame. `aim` null (touch, keys alone, a film) hides everything. */
 function update(g:Scene,aim:AimView|null,on:boolean){
  const p=g.player
  if(!on||!aim||!(p.hp>0)){root.visible=false;return}
  root.visible=true
  const kit=kits.get(p.kit||'')||kits.get(PILOT_IDS[0])!
  if(shown!==kit){for(const other of kits.values())if(other!==kit)hide(other);shown=kit}
  cursor.visible=!!aim.point
  if(aim.point)cursor.position.set(aim.point.x,Y+.02,aim.point.z)
  // On the way back to the ship the rules take no strikes: the cursor stays, the rest goes.
  const armed=g.phase!=='return'
  kit.group.visible=armed
  line.visible=armed&&!!aim.point
  if(!armed){lockOn.visible=false;for(const part of kit.parts){part.edge.visible=false;if(part.fill)part.fill.visible=false};return}
  kit.group.position.set(p.x,Y,p.z);kit.group.rotation.y=aim.heading
  if(aim.point){
   line.position.set(p.x,Y-.01,p.z);line.rotation.y=aim.heading
   line.scale.z=Math.max(.01,Math.hypot(aim.point.x-p.x,aim.point.z-p.z)-.42)
  }
  const stage=p.stage||1
  aimTarget(p,g.enemies,aim.heading,stage,hit)
  lockOn.visible=!!hit.foe
  if(hit.foe){lockOn.position.set(hit.foe.x,Y+.01,hit.foe.z);lockOn.scale.setScalar(bodyRadius(hit.foe)+.3)}
  for(const part of kit.parts){
   const ready=shapeReady(part.shape,p,g.tick)&&placeShape(part.shape,p,aim.heading,hit.foe,hit.near,stage,spot).on
   part.edge.visible=ready;if(part.fill)part.fill.visible=ready
   if(!ready)continue
   part.edge.position.set(spot.x,Y,spot.z);part.edge.rotation.y=spot.yaw
   if(part.fill){part.fill.position.set(spot.x,Y-.02,spot.z);part.fill.rotation.y=spot.yaw}
  }
 }
 /** For the hidden pass that links pipelines before play: everything visible once, by the pilot. */
 function prepare(at:T.Vector3){
  root.visible=true;cursor.visible=line.visible=lockOn.visible=true
  cursor.position.set(at.x,Y,at.z-2);line.position.set(at.x,Y,at.z);lockOn.position.set(at.x+2,Y,at.z-3)
  for(const kit of kits.values()){
   kit.group.visible=true;kit.group.position.set(at.x,Y,at.z)
   for(const part of kit.parts){part.edge.visible=true;part.edge.position.set(at.x,Y,at.z-3);if(part.fill){part.fill.visible=true;part.fill.position.set(at.x,Y,at.z-3)}}
  }
  // The next update() shows only the pilot's own kit again.
  shown=null
 }
 return {update,prepare,
  /** For tests: which pieces are on. */
  get report(){return {on:root.visible,cursor:root.visible&&cursor.visible,lock:root.visible&&lockOn.visible,
   shapes:shown&&root.visible?shown.parts.filter(part=>part.edge.visible).map(part=>({move:part.shape.move,x:+part.edge.position.x.toFixed(2),z:+part.edge.position.z.toFixed(2),yaw:+part.edge.rotation.y.toFixed(3)})):[]}}}
}
