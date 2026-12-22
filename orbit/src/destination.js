// A presentation is keyed by the authority's simulation manifest. Only
// The requested stage controls the preview. Verified flights check the server manifest before play.
import {worldFor} from '../../server/expedition-sim.js'

const refinery=Object.freeze({
 id:'kestrel-9',version:1,title:'Kestrel IX',site:'Refinery',sector:'09',
 threat:'Vent flares',objective:'Keeper core',terrain:'planet-kestrel',
 sky:0x122443,fog:0x102324,density:.013,mist:0x768497,
 ambient:0x98b9cc,ground:0x49332a,sun:0xffe3c5,rim:0x73d8eb,
 sunrise:Object.freeze([-.117,.136,-1]),vaporDrift:Object.freeze([-.09,-.4])
})
export function sceneFor(world){
 if(world.version===1&&world.assets.includes('refinery')){
  if(world.id==='rime-3')return {...refinery,id:world.id,title:'Rime III',site:'Iceworks',objective:'Marshal seal',threat:'Frost barrage',fog:0x426980,ambient:0x84ddff,sun:0xcbf6ff}
  if(world.id==='cinder-7')return {...refinery,id:world.id,title:'Cinder VII',site:'Smelter',objective:'Pyre heart',threat:'Pyre rush',fog:0x762d19,ambient:0xff7951,sun:0xffac65}
 }
 if(world.id!==refinery.id||world.version!==refinery.version||!world.assets.includes('refinery'))
  throw Error('No matching planet art for this expedition')
 return refinery
}
export const map=worldFor(typeof location==='undefined'?1:Number(new URLSearchParams(location.search).get('stage')))
export const destination=sceneFor(map)
export function routeInfo({id,version,title,site,threat,objective,terrain}=destination){
 return {id,version,title,brief:[site,threat,objective].join(' · '),terrain}
}
