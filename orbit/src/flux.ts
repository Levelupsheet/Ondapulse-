import {map} from './destination.js'
import * as T from 'three/webgpu'

type Burst = {
  kind: string
  radius: number
  start: number
  end: number
  from: number[] | null
  x: number
  z: number
}

// The edge of an impact stays on its gameplay radius. Only the inner wave moves.
export function fluxPool(scene: T.Group, glow: T.Texture) {
  function atlas(warning: boolean) {
    const image = document.createElement('canvas')
    image.width = image.height = 384
    const ctx = image.getContext('2d')!
    const gradient = ctx.createRadialGradient(192,192,0,192,192,192)
    for(const [t,alpha] of (warning
      ? [[0,.03],[.6,.09],[.88,.21],[.972,.68],[.987,1],[1,0]]
      : [[0,0],[.23,.025],[.78,.15],[.88,.5],[.92,1],[.95,.27],[1,0]])) {
      gradient.addColorStop(t,'rgba(255,255,255,'+alpha+')')
    }
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,384,384)
    ctx.translate(192,192)
    let seed = 7889
    function jitter(){seed=(seed*16807)%2147483647;return seed/2147483647}
    if(warning) {
      ctx.fillStyle='#ffffffcd'
      for(let j=0;j<48;j++) {
        ctx.rotate(Math.PI/24)
        ctx.fillRect(-1.5,-180,3,j%4===0?22:8)
      }
    } else {
      ctx.globalCompositeOperation='lighter'
      for(let j=0;j<95;j++){
        ctx.rotate(jitter()*Math.PI)
        ctx.lineWidth=.8+jitter()*2
        ctx.strokeStyle='rgba(255,255,255,'+(.25+jitter()*.65)+')'
        ctx.beginPath()
        let y=jitter()*88
        ctx.moveTo(0,y)
        for(let i=0;i<8;i++) {
          y+=9+jitter()*9
          ctx.lineTo(jitter()*24-12,y)
        }
        ctx.stroke()
      }
    }
    return new T.CanvasTexture(image)
  }
  const charge=atlas(true)
  const blast=atlas(false)
  const plane=new T.PlaneGeometry()
  const channel=(map:T.Texture)=>new T.MeshBasicMaterial({color:0xffffff,transparent:true,
    map,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})
  function floor(parent:T.Object3D,texture:T.Texture) {
    const field = new T.Mesh(plane,channel(texture))
    field.rotation.x=-Math.PI/2
    field.visible=false
    parent.add(field)
    return field
  }
  function warning(parent:T.Group) {return floor(parent,charge)}
  const refinery=map.id==='kestrel-9'
  // Short, chipped plates thrown by the surface blast. Use the existing
  // twelve instanced transforms, keeping the centre open for the pilot.
  const shard=refinery?new T.BufferGeometry():new T.OctahedronGeometry(1)
  if(refinery){
    shard.setAttribute('position',new T.Float32BufferAttribute([
     -1,-.4,-.6, .63,-.62,-.85, .92,-.3,.57, -.39,-.69,.98,
     -.9,.34,-.36, .53,.64,-.57, .74,.25,.27, -.28,.42,.69],3))
    shard.setIndex([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0])
    shard.computeVertexNormals()
  }
  const pose=new T.Object3D()
  const impactColor=map.id==='rime-3'?0x60baff:map.id==='cinder-7'?0xff5023:0xff8747
  // Batch all simultaneous impacts. Each separate InstancedMesh requires
  // another TSL program on the WebGL fallback, even for identical debris.
  // Keep the telegraphs independent of this decorative debris budget.
  const maxChips=12*8
  const fracture=new T.InstancedMesh(shard,new T.MeshStandardMaterial({
    color:refinery?0x563b2b:impactColor,emissive:impactColor,emissiveIntensity:.54,metalness:.42,roughness:.21}),maxChips)
  fracture.frustumCulled=false
  fracture.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fracture.visible=false
  scene.add(fracture)
  function makeSlot(){
    const group = new T.Group()
    const ring = floor(group,blast)
    const ray = new T.BufferGeometry()
    const coords = new T.BufferAttribute(new Float32Array(3*16),3)
    coords.setUsage(T.DynamicDrawUsage)
    ray.setAttribute('position',coords)
    const trace = new T.Line(ray,new T.LineBasicMaterial({color:0xfaffff,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
    trace.frustumCulled=false
    const flash=new T.Sprite(new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,
      transparent:true,depthWrite:false,toneMapped:false}))
    const sparks = new T.BufferGeometry()
    const ends=new T.BufferAttribute(new Float32Array(3*36),3)
    ends.setUsage(T.DynamicDrawUsage)
    sparks.setAttribute('position',ends)
    const shower = new T.LineSegments(sparks,new T.LineBasicMaterial({transparent:true,
      blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
    shower.frustumCulled=false
    // World-space bolt keeps its width even on GPUs restricted to 1px lines.
    const bolt=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({
      color:0x64f8ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
    const arcs=new T.BufferGeometry()
    const forks=new T.BufferAttribute(new Float32Array(6*10*2*3),3).setUsage(T.DynamicDrawUsage)
    arcs.setAttribute('position',forks)
    const lightning=new T.LineSegments(arcs,new T.LineBasicMaterial({color:0xd5bbff,
      depthWrite:false,blending:T.AdditiveBlending,transparent:true,toneMapped:false}))
    lightning.frustumCulled=false
    group.add(trace,flash,shower,bolt,lightning)
    scene.add(group)
    return {group,ring,trace,bolt,coords,shower,ends,flash,lightning,forks}
  }
  const pool: ReturnType<typeof makeSlot>[]=[]
  function update(events:Burst[],tick:number,motion:boolean){
    let chips=0,energy=0
    for(let i=events.length;i<pool.length;i++)pool[i].group.visible=false
    for(let i=0;i<events.length;i++){
      const {group,ring,trace,bolt,coords,shower,ends,flash,lightning,forks}=pool[i]??(pool[i]=makeSlot())
      const e=events[i], u=(tick-e.start)/(e.end-e.start)
      group.visible=true
      group.position.set(e.x,0,e.z)
      const tint=e.kind==='impact'?impactColor:e.kind==='surge'||e.kind==='shift'?0xbb6aff:e.kind==='salvage'?0xffb553:0x29e9ff
      const travel=e.radius*(.16+.84*(1-(1-u)**2))
      flash.position.y=e.from?1.43:.48
      flash.scale.setScalar((e.from?2.36:4.1)*(1-u*.8))
      flash.material.color.setHex(tint)
      flash.material.opacity=(motion?.81:.35)*(1-u)
      ring.visible=!e.from
      bolt.visible=trace.visible=!!e.from
      if(e.from){
        const dx=e.from[0]-e.x,dz=e.from[1]-e.z
        const v=motion?.8-.65*u:.5
        bolt.position.set(dx*v,1.4,dz*v);bolt.rotation.y=Math.atan2(dx,dz)
        bolt.scale.set(.145,.145,Math.max(.23,Math.hypot(dx,dz)*.36))
        bolt.material.opacity=1-.6*u
        for(let k=0;k<16;k++){
          const a=k/15, noise=motion?Math.sin(k*113+tick*9)*Math.sin(a*Math.PI)*.124:0
          coords.setXYZ(k,dx*a+noise,1.4+noise,dz*a-noise)
        }
        coords.needsUpdate=true
        trace.material.opacity=1-u*.65
      } else {
        ring.position.y=.18
        ring.scale.setScalar(travel*2.13)
        ring.material.color.setHex(tint)
        ring.material.opacity=(motion?.98:.5)*(1-u*u)
      }
      const impact=motion&&e.kind==='impact'&&u<1
      if(impact&&chips+12<=maxChips){
        const height=Math.min(3,e.radius)*Math.sin(Math.PI*Math.sqrt(u))
        for(let j=0;j<12;j++){
          const a=j*2.4+e.start,b=.6+.4*Math.sin(3.7*j),r=travel*(.42+.38*b)
          if(refinery){
            const range=e.radius*(.13+(.69+.2*b)*u)
            const size=(.055+.072*b)*Math.min(1,5*(1-u))
            pose.position.set(Math.cos(a)*range,.12+4*u*(1-u)*(.32+.84*b),Math.sin(a)*range)
            pose.rotation.set(a+u*5*b,a-u*3,u*7)
            pose.scale.set(size,size*.71,size*1.69)
          }else{
            pose.position.set(Math.cos(a)*r,.22+height*b*.42,Math.sin(a)*r)
            pose.rotation.set(.4*Math.sin(a),a,-.45*Math.cos(a))
            pose.scale.set(height*.098,height*(.32+.39*b),height*.11)
          }
          pose.position.x+=e.x
          pose.position.z+=e.z
          pose.updateMatrix()
          fracture.setMatrixAt(chips++,pose.matrix)
        }
        energy=Math.max(energy,refinery?.75*(1-u)**4:.18+(1-u)**3)
      }
      lightning.material.color.setHex(impact?impactColor:0xd5bbff)
      lightning.visible=motion&&['pulse','surge','shift','impact'].includes(e.kind)
      if(lightning.visible){
       lightning.material.opacity=1-u*u
       for(let i=0;i<6;i++){
        const angle=i*Math.PI/3+e.start
        let x=0,y=1.6,z=0
        for(let j=0;j<10;j++){
         const k=2*(10*i+j),a=(j+1)/10
         forks.setXYZ(k,x,y,z)
         const bend=.35*Math.sin(k*13.3+Math.floor(tick/2)*7)*Math.sin(a*Math.PI)
         x=Math.cos(angle)*a*travel+bend
         y=.25+(1-a)*1.35+Math.abs(bend)*1.9
         z=Math.sin(angle)*a*travel-bend
         forks.setXYZ(k+1,x,y,z)
        }
       }
       forks.needsUpdate=true
      }
      shower.visible=motion
      if(!motion)continue
      shower.material.color.setHex(tint)
      shower.material.opacity=1-u*u
      for(let j=0;j<18;j++){
        const a=j*2.4+e.start, reach=(e.from?1.4:travel)*(.41+.61*Math.abs(Math.sin(17*j)))*(e.from?u:1)
        const x=Math.cos(a)*reach,z=Math.sin(a)*reach,y=(e.from?1.36:.16)+(j%5)*u*(1-u)
        ends.setXYZ(j*2,x,y,z)
        ends.setXYZ(j*2+1,x*.86,y+.12,z*.86)
      }
      ends.needsUpdate=true
    }
    fracture.visible=chips>0
    fracture.count=chips
    if(chips){
      fracture.material.emissiveIntensity=energy
      fracture.instanceMatrix.needsUpdate=true
    }
  }
  // The loading pass only submits real render objects. No fake gameplay
  // impacts are added. update() resets their visibility on the next frame.
  function prepare(position:T.Vector3){
    fracture.count=1
    fracture.visible=true
    if(!pool.length)pool.push(makeSlot())
    const first=pool[0]
    first.group.position.copy(position)
    first.group.traverse(o=>{o.visible=true})
  }
  return {warning,update,prepare,dispose(){charge.dispose();blast.dispose();plane.dispose();shard.dispose()}}
}
