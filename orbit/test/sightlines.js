// Browser geometry audit. Only static opaque terrain can fail this test.
// Enemy silhouettes, effects, landing and the hull fade require gameplay review.
import * as T from 'three/webgpu'
import {buildOutpost} from '../src/outpost'
import {expedition,OUTPOST} from '../../server/expedition-sim.js'

export async function inspect(compact){
 const outpost=await buildOutpost(false,compact)
 const {camera,scene}=outpost
 const terrain=scene.children[0]
 const ray=new T.Raycaster()
 const target=new T.Vector3(),direction=new T.Vector3()
 const results=[]
 for(const aspect of [390/800,1366/768,844/390]){
  for(const mode of ['wave','close','far','boarding']){
   const g=expedition()
   g.phase=mode==='boarding'?'return':'active'
   g.tick=500
   const p=g.player
   const keeper=mode==='close'||mode==='far'
   if(keeper)g.enemies.push({id:1,type:'keeper',hp:345,max:345,phase:1,hit:0,warn:null})
   if(mode==='boarding')g.defeat={tick:300,x:0,z:0,id:1}
   const row={aspect,mode,samples:0,torso:0,helmet:0,outside:0,full:0,example:null,partial:[]}
   for(const [x,z,r] of OUTPOST.obstacles){
    for(let a=0;a<16;a++){
     p.x=x+Math.cos(a*Math.PI/8)*(r+.50)
     p.z=z+Math.sin(a*Math.PI/8)*(r+.50)
     if(Math.abs(p.x)>13||Math.abs(p.z)>20)continue
     if(keeper)Object.assign(g.enemies[0],{x:p.x,z:p.z-(mode==='close'?3:8)})
     if(mode==='boarding')g.pad={x:p.x,z:p.z}
     outpost.draw(g,aspect,1,false,null,false,compact?0:2)
     scene.updateMatrixWorld(true)
     row.samples++
     let blocked=0
     for(const [part,y] of [['torso',1.4],['helmet',2.08]]){
      target.set(p.x,y,p.z)
      direction.subVectors(target,camera.position)
      ray.far=direction.length()-.02
      ray.set(camera.position,direction.normalize())
      const projected=target.clone().project(camera)
      if(Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1)row.outside++
      const hits=[]
      terrain.traverseVisible(obj=>{
       if(!obj.isMesh||obj.material.transparent||!obj.material.visible)return
       ray.intersectObject(obj,false,hits)
      })
      if(hits.length){blocked++;row[part]++}
     }
     if(blocked===1)row.partial.push([p.x,p.z])
     if(blocked===2){
      row.full++
      row.example??=[p.x,p.z]
     }
    }
   }
   results.push(row)
  }
 }
 outpost.dispose()
 return results
}
