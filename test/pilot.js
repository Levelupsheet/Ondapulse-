// A scripted ground pilot for tests: walks at the nearest enemy, uses strike, pulse and surge,
// and steps out of marked attacks. It never presses dodge.
export function pilot(g){
 const p=g.player
 const target=g.phase==='return'?(g.shard||g.pad):g.enemies[0]??p
 const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)
 const m=d>(g.phase==='return'?1:3)?1/d:0
 // Step out of a marked area the way a player would: take the heading that ends
 // furthest outside every warning. Standing in a Keeper attack no longer wins.
 const areas=g.phase==='active'?g.enemies.flatMap(e=>e.warn?.areas||[]):[]
 const margin=(x,z)=>Math.min(...areas.map(a=>Math.hypot(a.x-x,a.z-z)-a.r))
 if(areas.length&&margin(p.x,p.z)<.7){
  let best=[0,0],score=-Infinity
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,x=Math.sin(a),z=Math.cos(a),v=margin(p.x+x*2.5,p.z+z*2.5)
   if(v>score){score=v;best=[x,z]}
  }
  return {x:best[0],z:best[1],buttons:13}
 }
 return {x:dx*m,z:dz*m,buttons:13}
}
