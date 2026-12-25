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
 // ---------- pilot moves: each has its own picture (directive package C, "each ability, on screen") ----------
 // Carbine: a thin white-hot tracer, a muzzle flare, a spent case, a glint where it lands.
 table['pilot.carbine']=counted({runtime:['planet'],meaning:'trail',peak:3,motion:{type:'travel'},
  defaults:{color:0x58f0ff,color2:0xffffff,ticks:6,length:9,radius:.5},
  layers:[
   {id:'flare',kind:'sprite',role:'primary',at:0,life:0,burst:1,tex:'flare',age:[3,4],size:[.6,.2],color:'param',white:.9,max:1,overdraw:.004},
   {id:'trail',kind:'ribbon',role:'meaning',mode:'trail',at:0,life:0,fill:'span',trail:3,width:[.13,.02],color:'param2',colorEnd:'param',white:.9,max:1,overdraw:.006},
   {id:'case',kind:'mesh',role:'secondary',at:0,life:0,burst:1,dir:'up',spread:.9,speed:[.07,.11],drag:.01,gravity:-.012,age:[20,26],size:[.05,.07],color:0xd8b060,glow:.3,max:1,overdraw:.001},
   {id:'pop',kind:'sprite',role:'primary',from:'span',at:0,life:0,burst:1,tex:'glint',age:[4,5],size:[.4,1.3],color:'param',white:.8,max:1,overdraw:.006},
   {id:'sparks',kind:'sprite',role:'secondary',from:'span',at:0,life:0,burst:4,tex:'spark',dir:'back',spread:1.2,speed:[.08,.2],drag:.07,gravity:-.004,
    age:[5,10],size:[.24,.05],stretch:2.4,color:'param2',colorEnd:'param',max:1,overdraw:.003},
   {id:'muzzle',kind:'light',role:'secondary',at:0,life:3,color:'param',intensity:1.5,distance:4,height:.3,max:1,overdraw:0}
  ]})
 // Throwing knife: a blade turning end over end (a glint laid again each tick at a new angle) on a
 // short pale streak, and a nick of sparks where it sticks.
 table['pilot.knife']=counted({runtime:['planet'],meaning:'trail',peak:8,motion:{type:'travel'},
  defaults:{color:0xc06bff,color2:0xf1dcff,ticks:8,length:9,radius:.5},
  layers:[
   {id:'trail',kind:'ribbon',role:'meaning',mode:'trail',at:0,life:0,fill:'span',trail:3,width:[.1,.01],color:'param2',colorEnd:'param',white:.5,max:1,overdraw:.004},
   {id:'blade',kind:'sprite',role:'primary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'glint',spin:.5,age:[2,2],size:[.95,.8],color:'param2',white:.9,max:1,overdraw:.006},
   {id:'edge',kind:'sprite',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'streak',dir:'back',spread:.05,speed:[.02,.04],age:[3,4],size:[.5,.2],stretch:2,color:'param',white:.3,max:1,overdraw:.004},
   {id:'stick',kind:'sprite',role:'primary',from:'span',at:0,life:0,burst:1,tex:'glint',rot:.78,age:[5,7],size:[1.3,.3],color:'param2',white:.9,max:1,overdraw:.006},
   {id:'nick',kind:'sprite',role:'secondary',from:'span',at:0,life:0,burst:5,tex:'spark',dir:'back',spread:.9,speed:[.08,.2],drag:.07,gravity:-.005,
    age:[5,10],size:[.22,.05],stretch:2.4,color:'param2',colorEnd:'param',max:1,overdraw:.003}
  ]})
 // Cinder bolt: a burning head that sheds embers and smoke, and a small scorching burst on arrival.
 table['pilot.cinder']=counted({runtime:['planet'],meaning:'trail',peak:8,motion:{type:'travel'},
  defaults:{color:0xff6a3d,color2:0xffd25a,ticks:8,length:9,radius:.6},
  layers:[
   {id:'trail',kind:'ribbon',role:'meaning',mode:'trail',at:0,life:0,fill:'span',trail:6,width:[.34,.03],color:'param2',colorEnd:'param',white:.5,max:1,overdraw:.012},
   {id:'head',kind:'sprite',role:'primary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'dot',age:[2,3],size:[.95,.5],color:'param2',white:1,max:1,overdraw:.006},
   {id:'embers',kind:'sprite',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',rate:2,tex:'spark',dir:'back',spread:.7,lift:.4,speed:[.02,.07],drag:.04,gravity:.002,
    age:[8,16],size:[.16,.03],stretch:1.6,color:'param2',colorEnd:'param',max:1,overdraw:.004},
   {id:'smoke',kind:'sprite',role:'secondary',anchor:'follow',at:1,life:0,fill:'span',rate:.5,tex:'smoke',dir:'up',spread:.6,speed:[.006,.014],lift:.2,
    age:[14,20],size:[.3,.7],color:0x4a3c34,colorEnd:0x16110e,blend:[.9,1],alpha:.3,spin:.02,max:1,overdraw:.012},
   {id:'burst',kind:'flipbook',role:'primary',from:'span',at:0,life:0,burst:1,sheet:'blast',age:[12,16],size:[.7,1.5],color:'param2',colorEnd:0x2a2420,blend:[0,.8],white:.6,max:1,overdraw:.02},
   {id:'sparks',kind:'sprite',role:'secondary',from:'span',at:0,life:0,burst:7,tex:'spark',dir:'hemi',speed:[.07,.18],drag:.06,gravity:-.005,
    age:[7,14],size:[.24,.05],stretch:2.2,color:'param2',colorEnd:'param',max:1,overdraw:.004},
   {id:'scorch',kind:'decal',role:'secondary',from:'span',at:0,life:150,shape:'scorch',radius:.55,color:0x0c0907,alpha:.5,max:1,overdraw:.01},
   {id:'glow',kind:'light',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',color:'param',intensity:2.5,distance:5,height:.2,max:1,overdraw:0}
  ]})
 // The recon drone's shot lands: a small pale cross and a ring that closes on the mark.
 table['pilot.drone.mark']=counted({runtime:['planet'],meaning:'ring',peak:2,
  defaults:{color:0x58f0ff,color2:0xdcfcff,radius:.8},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:8,byRadius:true,radius:[1,.3],thickness:.08,color:'param',max:1,overdraw:.004},
   {id:'pop',kind:'sprite',role:'primary',at:0,life:0,burst:1,tex:'glint',age:[4,5],size:[.3,1],color:'param2',white:.9,max:1,overdraw:.004},
   {id:'chips',kind:'sprite',role:'secondary',at:0,life:0,burst:3,tex:'spark',dir:'hemi',speed:[.06,.14],drag:.07,gravity:-.004,age:[5,9],size:[.2,.04],stretch:2.2,color:'param2',colorEnd:'param',max:1,overdraw:.002}
  ]})
 // Seismic slam, wound up: the arc it will hit fills in the pilot's colours over the rule's lead
 // while grit lifts off the floor inside it and light gathers at the suit.
 const cone=table['ground.zone.cone'].layers.find((/** @type {any} */l)=>l.kind==='decal')
 table['pilot.slam.wind']=counted({runtime:['planet'],meaning:'outline',peak:50,
  defaults:{color:0xffd98a,color2:0xffffff,radius:KITS.bulwark.slam.reach,half:KITS.bulwark.slam.half,ticks:KITS.bulwark.slam.lead*K},
  layers:[
   {...cone,id:'outline',mode:'fill',hot:6,linger:4},
   {id:'grit',kind:'sprite',role:'secondary',at:0,life:0,fill:'span',rate:.5,tex:'smoke',dir:'up',spread:.5,speed:[.008,.02],byRadius:true,scatter:.3,ahead:.5,height:.05,
    age:[14,22],size:[.12,.3],color:0x8a7a66,colorEnd:0x2a2420,blend:[.9,1],alpha:.3,spin:.02,max:1,overdraw:.03},
   {id:'motes',kind:'sprite',role:'secondary',at:0,life:0,fill:'span',rate:1,tex:'spark',dir:'up',spread:.3,speed:[.03,.07],byRadius:true,scatter:.16,height:.02,
    age:[8,14],size:[.05,.01],stretch:2.4,color:'param2',colorEnd:'param',max:1,overdraw:.004},
   {id:'gather',kind:'sprite',role:'primary',at:0,life:0,fill:'span',rate:.2,tex:'ring',byRadius:true,height:.02,age:[10,12],size:[.5,.12],color:'param',white:.3,alpha:.6,max:1,overdraw:.02},
   {id:'glow',kind:'light',role:'secondary',at:0,life:0,fill:'span',color:'param',intensity:3,distance:7,height:1.2,max:1,overdraw:0}
  ]})
 // Thousand cuts begins: the reach of the dashes closes in on the pilot, who is gone a moment later.
 table['pilot.flurry']=counted({runtime:['planet'],meaning:'ring',peak:6,
  defaults:{color:0xc06bff,color2:0xf1dcff,radius:KITS.wraith.flurry.range,ticks:16},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:0,fill:'span',byRadius:true,radius:[1,.12],thickness:.035,color:'param',max:1,overdraw:.03},
   {id:'echo',kind:'shockwave',role:'secondary',at:5,life:12,byRadius:true,radius:[.7,.1],thickness:.03,color:'param2',max:1,overdraw:.02},
   {id:'wisps',kind:'sprite',role:'secondary',at:0,life:0,burst:14,tex:'streak',dir:'ring',byRadius:true,ringR:.12,speed:[.01,.03],lift:1.2,height:.3,
    age:[10,18],size:[.05,.01],stretch:3,color:'param2',colorEnd:'param',max:1,overdraw:.006},
   {id:'veil',kind:'screen',at:0,life:20,flash:0,vignette:.3,fringe:0,speedLines:0},
   {id:'glow',kind:'light',role:'secondary',at:0,life:12,color:'param',intensity:4,distance:9,height:1.2,max:1,overdraw:0}
  ]})
 // One dash of it (and a blink strike): a wide pale streak, after-images hanging where the suit
 // passed, and a bright cross where the cut lands.
 table['pilot.cut']=counted({runtime:['planet'],meaning:'streak',peak:6,motion:{type:'travel'},
  defaults:{color:0xc06bff,color2:0xf1dcff,ticks:6,length:5,radius:1},
  layers:[
   {id:'streak',kind:'ribbon',role:'meaning',mode:'trail',at:0,life:0,fill:'span',trail:6,width:[.8,.05],height:.9,gain:1.4,color:'param2',colorEnd:'param',white:.6,max:1,overdraw:.03},
   {id:'ghost',kind:'sprite',role:'primary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'dot',height:.95,age:[14,18],size:[1.3,.9],color:'param',alpha:.5,white:.15,max:1,overdraw:.05},
   {id:'cross',kind:'sprite',role:'primary',from:'span',at:0,life:0,burst:1,tex:'glint',rot:.78,height:1,age:[6,8],size:[.6,2.6],color:'param2',white:.9,max:1,overdraw:.012},
   {id:'sparks',kind:'sprite',role:'secondary',from:'span',at:0,life:0,burst:6,tex:'spark',dir:'cone',spread:1.2,speed:[.1,.24],drag:.07,gravity:-.004,height:1,
    age:[6,12],size:[.28,.05],stretch:2.4,color:'param2',colorEnd:'param',max:1,overdraw:.004},
   {id:'glow',kind:'light',role:'secondary',from:'span',at:0,life:5,color:'param',intensity:3,distance:6,height:1,max:1,overdraw:0},
   {id:'kick',kind:'camera',from:'span',at:0,trauma:.1,zoom:0,hitStop:0}
  ]})
 // Where a pilot was a moment ago (a blink, a shadow step): the air closing on the spot.
 table['pilot.vanish']=counted({runtime:['planet'],meaning:'ring',peak:2,
  defaults:{color:0xc06bff,color2:0xf1dcff,radius:1.1},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:9,byRadius:true,radius:[1,.15],thickness:.07,color:'param',max:1,overdraw:.008},
   {id:'wisps',kind:'sprite',role:'secondary',at:0,life:0,burst:6,tex:'smoke',dir:'up',spread:.5,speed:[.01,.03],byRadius:true,scatter:.3,height:.6,
    age:[12,18],size:[.3,.6],color:'param',colorEnd:0x16101e,blend:[.4,1],alpha:.35,spin:.03,max:1,overdraw:.03}
  ]})
 // ---------- the roster's deaths: the remains are bodies (ground-looks.ts); this is the moment ----------
 // A machine going down in its own accent colour: no fireball, so the falling parts stay in view.
 table['roster.death']=counted({runtime:['planet'],meaning:'ring',peak:3,
  defaults:{color:0x66c8ff,color2:0xffffff,radius:1.2},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:12,byRadius:true,radius:[.25,1.4],thickness:.07,color:'param',max:1,overdraw:.012},
   {id:'core',kind:'sprite',role:'primary',at:0,life:0,burst:1,tex:'dot',byRadius:true,age:[5,6],size:[1.6,.4],color:'param',white:.8,alpha:.7,max:1,overdraw:.02},
   {id:'sparks',kind:'sprite',role:'secondary',at:0,life:0,burst:12,tex:'spark',dir:'hemi',speed:[.08,.24],drag:.05,gravity:-.006,
    age:[9,18],size:[.3,.06],stretch:2.4,color:'param2',colorEnd:'param',max:1,overdraw:.006},
   {id:'smoke',kind:'sprite',role:'secondary',at:6,life:0,burst:3,tex:'smoke',dir:'up',spread:.5,byRadius:true,scatter:.3,speed:[.006,.014],drag:.04,
    age:[26,38],size:[.5,1.1],color:0x4a4440,colorEnd:0x16110e,blend:[.9,1],alpha:.3,spin:.01,max:1,overdraw:.04},
   {id:'debris',kind:'mesh',role:'secondary',at:0,life:0,burst:5,dir:'hemi',speed:[.07,.2],drag:.01,gravity:-.011,age:[24,36],size:[.09,.2],color:'param',glow:.5,max:1,overdraw:.003},
   {id:'glow',kind:'light',role:'secondary',at:0,life:9,color:'param',intensity:4,distance:8,height:.8,max:1,overdraw:0},
   {id:'shake',kind:'camera',at:0,trauma:.12,zoom:0,hitStop:0}
  ]})
 // Something soft going down (a swarmling, a lobber's sac): a splash and a stain in its colour.
 table['roster.splat']=counted({runtime:['planet'],meaning:'ring',peak:2,
  defaults:{color:0xffd43a,color2:0xffffff,radius:.8},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:9,byRadius:true,radius:[.2,1.2],thickness:.09,color:'param',max:1,overdraw:.006},
   {id:'drops',kind:'sprite',role:'primary',at:0,life:0,burst:8,tex:'dot',dir:'hemi',speed:[.05,.14],drag:.03,gravity:-.012,byRadius:true,height:.3,
    age:[10,16],size:[.16,.05],color:'param',white:.2,max:1,overdraw:.004},
   {id:'stain',kind:'decal',role:'secondary',at:1,life:160,shape:'scorch',byRadius:true,radius:.8,color:'param',alpha:.4,max:1,overdraw:.02}
  ]})
 // A warder's diamond breaking: shards of light thrown outward and a ring that rings twice.
 table['roster.shatter']=counted({runtime:['planet'],meaning:'ring',peak:3,
  defaults:{color:0xff7ae0,color2:0xffffff,radius:1.4},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:14,byRadius:true,radius:[.2,1.5],thickness:.05,color:'param',max:1,overdraw:.012},
   {id:'echo',kind:'shockwave',role:'secondary',at:5,life:14,byRadius:true,radius:[.2,1.1],thickness:.035,color:'param2',max:1,overdraw:.008},
   {id:'shards',kind:'sprite',role:'primary',at:0,life:0,burst:12,tex:'glint',dir:'sphere',speed:[.05,.16],drag:.05,gravity:-.004,spin:.2,
    age:[12,22],size:[.5,.1],color:'param2',colorEnd:'param',white:.7,max:1,overdraw:.01},
   {id:'chips',kind:'mesh',role:'secondary',at:0,life:0,burst:6,dir:'sphere',speed:[.07,.18],drag:.01,gravity:-.01,age:[26,38],size:[.08,.16],color:'param',glow:1,max:1,overdraw:.003},
   {id:'glow',kind:'light',role:'secondary',at:0,life:10,color:'param',intensity:5,distance:9,height:.4,max:1,overdraw:0}
  ]})
 return table
})()
/** The names this file adds to the shared table. */
export const GROUND_OWN=Object.freeze(Object.keys(GROUND_EFFECTS).filter(name=>!(name in EFFECTS)))
