// A presentation is keyed by the authority's simulation manifest. Only
// public route data is sent to the flight UI. No query string selects a biome.
import {OUTPOST} from '../../server/expedition-sim.js'

const refinery=Object.freeze({
 id:'kestrel-9',version:1,title:'Kestrel IX',site:'Refinery',sector:'09',
 threat:'Vent flares',objective:'Keeper core',terrain:'planet-kestrel',
 sky:0x122443,fog:0x102324,density:.013,mist:0x768497,
 ambient:0x98b9cc,ground:0x49332a,sun:0xffe3c5,rim:0x73d8eb,
 sunrise:Object.freeze([-.117,.136,-1]),vaporDrift:Object.freeze([-.09,-.4])
})
export function sceneFor(world){
 if(world.id!==refinery.id||world.version!==refinery.version||!world.assets.includes('refinery'))
  throw Error('No matching planet art for this expedition')
 return refinery
}
export const destination=sceneFor(OUTPOST)
export function routeInfo({id,version,title,site,threat,objective,terrain}=destination){
 return {id,version,title,brief:[site,threat,objective].join(' · '),terrain}
}
