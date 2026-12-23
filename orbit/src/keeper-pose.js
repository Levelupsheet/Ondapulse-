// The refinery Keeper marks its attack 31 simulation ticks in advance.
// Zero remaining by itself can also mean a cancelled windup. Only a
// confirmed impact is allowed to trigger a strike.
export function keeperPose(remaining,impactAge,phase,fall,motion){
 const charge=remaining>0?Math.min(1,.22+.78*(1-remaining/31)):0
 const release=impactAge>=0&&impactAge<12&&!fall?(1-impactAge/12)**2:0
 return {
  charge:motion?charge:0,
  release:motion?release:0,
  open:phase===2?1:0,
  brightness:(.84+charge*(motion?1.45:.34)+(motion?release*1.3:0))*(1-fall)
 }
}

// Impact events have no attacker ID. Match the exact advertised time and
// footprint. A guard hit elsewhere must never fire the Keeper's optics.
export function strikeTracker(){
 let warning=null,last=-1,owner=-1
 return (tick,enemy,events)=>{
  if(tick<last||owner!==enemy.id)warning=null
  owner=enemy.id
  last=tick
  if(enemy.warn)warning=enemy.warn
  if(!warning)return null
  const age=tick-warning.at
  if(!enemy.warn&&(age<0||age>=12)){
   warning=null
   return null
  }
  if(age>=0&&!events.some(e=>e.kind==='impact'&&e.start===warning.at&&
    warning.areas.some(a=>a.x===e.x&&a.z===e.z&&a.r===e.radius)))return null
  return warning
 }
}
