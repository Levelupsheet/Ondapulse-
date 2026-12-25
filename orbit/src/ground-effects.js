// The planet's effect table: the shared effects (fx/defs.js, unchanged) with the telegraphs on the
// simulation's clock, plus the looks only the ground fight needs, each built from the kit's own
// layer kinds. No imports from three or the page, so `node --test` validates every entry.
import {EFFECTS,worst} from './fx/defs.js'
import {KITS} from '../../server/expedition-sim.js'

/** Kit ticks in one simulation tick (60 / HZ). */
export const K=2
const AMBER=0xffa53c,RED=0xff2a44
/** Give every particle layer the worst-case count its own numbers allow. @param {any} def */
function counted(def){
 const span=def.defaults?.ticks||0
 return {...def,layers:def.layers.map((/** @type {any} */l)=>Array.isArray(l.age)?{...l,max:Math.max(1,worst(l,span))}:l)}
}
/** @type {Record<string,any>} */
export const GROUND_EFFECTS=(()=>{
 /** @type {Record<string,any>} */
 const shared=EFFECTS,table={...shared}
 // Red for the last nine simulation ticks, as before the kit.
 for(const shape of ['circle','lane','cone']){
  const name='ground.telegraph.'+shape,def=shared[name]
  table[name]={...def,layers:def.layers.map((/** @type {any} */l)=>l.kind==='decal'?{...l,hot:9*K}:l.id==='hot'?{...l,at:-9*K}:l)}
 }
 // A sentry's aim follows the pilot until it fires. The lane is laid again when the aim moves;
 // this copy has no cues, so a re-aim is silent.
 const lane=table['ground.telegraph.lane']
 table['ground.telegraph.aim']={...lane,layers:lane.layers.filter((/** @type {any} */l)=>l.kind!=='cue')}
 // A bolt whose flight the simulation owns: it can be stopped by a column or by a suit at any
 // tick, so it has no ribbon (a ribbon keeps flying for a moment after it is stopped).
 table['ground.bolt.flight']={runtime:['planet'],meaning:'head',peak:6,motion:{type:'travel'},
  defaults:{color:0xffb060,color2:0xff7a2a,ticks:32,length:12,radius:.8},
  layers:[
   {id:'head',kind:'sprite',role:'meaning',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'dot',age:[2,3],size:[.8,.45],color:'param',white:1,max:3,overdraw:.004},
   {id:'tail',kind:'sprite',role:'primary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'streak',dir:'back',spread:.02,speed:[.03,.05],age:[4,6],size:[1.1,.4],stretch:3,
    color:'param',colorEnd:'param2',white:.5,max:6,overdraw:.006}
  ]}
 // Ground that stays marked for as long as the simulation says: the telegraph's outline, held,
 // with a fill that drains as the time runs out.
 for(const shape of ['circle','lane','cone']){
  const def=table['ground.telegraph.'+shape]
  table['ground.zone.'+shape]={...def,layers:def.layers.filter((/** @type {any} */l)=>l.kind!=='cue').map((/** @type {any} */l)=>({...l,mode:'drain',hot:0}))}
 }
 // An event the planet has no picture for yet still shows where and how wide it is.
 table['ground.mark']={runtime:['planet'],meaning:'ring',peak:6,
  defaults:{color:0x58f0ff,color2:0xffffff,radius:2,ticks:16},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:0,fill:'span',byRadius:true,radius:[.12,1],thickness:.06,color:'param',max:1,overdraw:.02},
   {id:'core',kind:'sprite',role:'secondary',at:0,life:0,burst:1,tex:'dot',height:.3,age:[6,8],size:[1.4,.3],color:'param',white:.7,max:1,overdraw:.01}
  ]}
 // Where a hostile is about to arrive: a held ring that drains for the whole warning, light
 // rising out of the spot, and a ring as it steps out. The span is the warning.
 const circle=table['ground.zone.circle'].layers.find((/** @type {any} */l)=>l.kind==='decal')
 table['ground.arrival']=counted({runtime:['planet'],meaning:'outline',peak:20,
  defaults:{color:RED,color2:AMBER,radius:1.3,ticks:84},
  layers:[
   {...circle,id:'outline'},
   {id:'column',kind:'sprite',role:'primary',at:0,life:0,fill:'span',rate:.5,tex:'streak',dir:'up',spread:.05,speed:[.05,.09],byRadius:true,scatter:.55,height:.05,
    age:[14,22],size:[.16,.5],stretch:3,color:'param2',colorEnd:'param',white:.4,max:1,overdraw:.03},
   {id:'core',kind:'sprite',role:'secondary',at:0,life:0,fill:'span',rate:.1,tex:'dot',byRadius:true,height:.25,age:[16,20],size:[1.1,1.6],color:'param',alpha:.5,white:.2,max:1,overdraw:.03},
   {id:'out',kind:'shockwave',role:'secondary',from:'span',at:0,life:12,byRadius:true,radius:[.3,1.5],thickness:.08,color:'param2',max:1,overdraw:.01}
  ]})
 // The flamethrower: one puff of the cone for every tick of fire the rules report.
 const F=KITS.ember.flame
 table['ground.flame.cone']=counted({runtime:['planet'],meaning:'jet',peak:5,
  defaults:{color:0xffd25a,color2:0xff4a1a,radius:F.reach,half:F.half},
  layers:[
   {id:'jet',kind:'sprite',role:'meaning',at:0,life:0,burst:7,tex:'dot',dir:'cone',spread:F.half*.8,speed:[.075,.12],drag:.05,byRadius:true,height:.22,
    age:[8,12],size:[.04,.11],color:'param',colorEnd:'param2',white:.35,alpha:.5,max:1,overdraw:.06},
   {id:'smoke',kind:'sprite',role:'secondary',at:4,life:0,burst:1,tex:'smoke',dir:'cone',spread:F.half,speed:[.05,.08],drag:.04,lift:.25,byRadius:true,height:.24,
    age:[16,24],size:[.1,.26],color:0x4a3c34,colorEnd:0x16110e,blend:[.9,1],alpha:.22,spin:.02,max:1,overdraw:.03},
   {id:'glow',kind:'light',role:'secondary',at:0,life:8,color:'param2',intensity:3,distance:8,height:1,max:1,overdraw:0}
  ]})
 // The orbital lance landing along its painted line: position is the pilot's end, `to` the far end.
 table['ground.lance.fire']=counted({runtime:['planet'],meaning:'beam',peak:4,
  defaults:{color:0x9ff6ff,color2:0xffffff,ticks:14,length:14,radius:1.2},
  layers:[
   {id:'beam',kind:'beam',role:'meaning',at:0,life:0,fill:'span',width:1.5,jitter:.08,scroll:.3,color:'param',white:1,max:1,overdraw:.12},
   {id:'core',kind:'beam',role:'primary',at:0,life:8,width:.5,jitter:.02,scroll:.5,color:'param2',white:1,max:1,overdraw:.04},
   {id:'burn',kind:'sprite',role:'secondary',anchor:'end',at:0,life:0,burst:12,tex:'spark',dir:'hemi',speed:[.12,.3],drag:.05,gravity:-.006,
    age:[10,20],size:[.34,.06],stretch:2.4,color:'param2',colorEnd:'param',max:1,overdraw:.006},
   {id:'ring',kind:'shockwave',role:'secondary',anchor:'end',at:0,life:14,byRadius:true,radius:[.3,2.2],thickness:.06,color:'param',max:1,overdraw:.02},
   {id:'glow',kind:'light',role:'secondary',at:0,life:10,color:'param',intensity:7,distance:14,height:1.4,max:1,overdraw:0},
   {id:'kick',kind:'camera',at:0,trauma:.45,zoom:.02,hitStop:2},
   {id:'flash',kind:'screen',at:0,life:6,flash:.12,vignette:0,fringe:0,speedLines:0}
  ]})
 return table
})()
/** The names this file adds to the shared table. */
export const GROUND_OWN=Object.freeze(Object.keys(GROUND_EFFECTS).filter(name=>!(name in EFFECTS)))
