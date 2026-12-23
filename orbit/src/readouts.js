// The central crest hides 44 of the SVG's 480 units. The actual wing
// tips are at 15 and 465. Keep a sliver of colour while the Keeper lives.
export function wingExtent(fraction){
 return fraction>0?22+Math.max(3,203*Math.min(1,fraction)):22
}

// Ground warnings are fixed in world space until the 30 Hz impact tick.
export function exposure(warning,player){
 return warning.areas.some(a=>Math.hypot(a.x-player.x,a.z-player.z)<=a.r)
}

export function raceRemaining(distance,length){
 // Rolling grids begin behind the line. The finish must never wrap to zero.
 return Math.max(0,length-Math.max(0,distance))
}

// Display observed target health loss. This includes allied damage and
// never assumes which attack, player or reward caused a change.
export function damageReadout(){
 let id,previous,last=-1,at=-Infinity,total=0
 return (enemy,tick)=>{
  if(!enemy||id!==enemy.id||tick<last){
   at=-Infinity
   total=0
  }else if(enemy.hp<previous){
   total=(tick-at<=5?total:0)+previous-enemy.hp
   at=tick
  }
  last=tick
  id=enemy?.id
  previous=enemy?.hp
  return tick-at<14?total:0
 }
}
