// Compare two steering strategies using identical spawns and full fire.
// These are deterministic probes, never estimates of human win rates.
import {createSimulation,enableEncounters,stepSimulation} from '../../server/abyss-simulation.js'
const results=[]
for(const stage of [1,2,3,4,8,12,16,32,80]){
 for(const [color,level,gear] of [['red',1,0],['blue',8,1],['purple',18,3]]){
  for(const steering of ['track','evade']){
   const result={stage,color,level,gear,steering,wins:0,repairs:0,dry:0,peakDry:0,supplies:0,ticks:0,bosses:0}
   for(let seed=123;seed<127;seed++){
    const s=enableEncounters(createSimulation(seed,color,stage,level,gear))
    let streak=0
    while(s.status==='active'&&s.encounter.phase!=='choice'&&s.tick<13500){
     const target=s.boss||s.enemies.find(e=>e.y<990)
     const x=target?target.x+target.width/2:360+200*Math.sin(s.tick/45)
     const y=1090+(steering==='track'?0:60*Math.sin(s.tick/10))
     const seq=s.pickupSeq
     stepSimulation(s,{dx:0,dy:0,fire:true,target:{x:Math.max(0,Math.min(720,x)),y}})
     if(s.pickupSeq!==seq){
      if(s.pickup.kind==='repair')result.repairs++
      if(s.pickup.kind==='ammo')result.supplies++
     }
     if(s.ammo){streak=0}else{result.dry++;result.peakDry=Math.max(result.peakDry,++streak)}
    }
    result.ticks+=s.tick;result.bosses+=s.bossesDown
    if(s.encounter.phase==='choice')result.wins++
   }
   results.push(result)
  }
 }
}
console.log(JSON.stringify(results,null,2))
