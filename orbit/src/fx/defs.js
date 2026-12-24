// Effect definitions for SheeTy Abyss, shared by every runtime (directive V2.0, foundation 5.3).
//
// This file is data plus the pure functions that judge it. It imports nothing, so the flight
// (SheeT src/fx/defs.js), the planet and the race (Ondapulse orbit/src/fx/defs.js) carry the same
// bytes (test: orbit/test/fx-defs.test.mjs) and Node can check every definition without a browser.
//
// An effect is a named list of layers on a timeline. Every time in this file is a whole number of
// simulation ticks (60 a second); nothing here is in milliseconds or frames, so an effect lasts
// the same on a 30 Hz phone and a 144 Hz monitor. Lengths are in effect units: one unit is one
// metre on the planet and in the race, and `unit` logical pixels in the flight (kit option).
//
// Layer fields shared by every kind:
//   id        unique inside the effect
//   kind      one of LAYER_KINDS
//   role      'meaning' (exactly one per effect: what the player must read), 'primary', 'secondary'
//   part      optional group name ('muzzle', 'trail', 'impact'); spawn('name#part') fires one group
//   at        tick offset from the effect's start; with from:'span' it counts from the end of the span
//   life      ticks the layer emits or shows; with fill:'span' it lasts until the end of the span
//   max       worst-case number of live particles (or instances) this layer can have at once
//   overdraw  approximate share of a phone screen this layer covers at its peak, summed over
//             stacked particles (1 = every pixel once)
//   byRadius  lengths are fractions of the event's radius instead of effect units
// The span is the one length an event may set: the lead of a telegraph, the flight time of a
// projectile, the time a boost is held. `ticks` in the spawn parameters overrides `defaults.ticks`.

export const TICKS_PER_SECOND=60;
export const LAYER_KINDS=Object.freeze(['sprite','flipbook','mesh','ribbon','beam','decal','shockwave','distortion','light','camera','screen','cue']);
const PARTICLES=new Set(['sprite','flipbook','mesh']);
const DRAWN=new Set(['sprite','flipbook','mesh','ribbon','beam','decal','shockwave','distortion']);
/** Layers that may carry the gameplay meaning: never one that a tier or a setting can remove. */
export const MEANING_KINDS=Object.freeze(['sprite','flipbook','ribbon','beam','decal','shockwave']);
/** The order layers are dropped to fit a tier (5.3). The last two are this kit's extension for an
 *  effect that is still over budget after the declared four. The meaning layer is in none of them. */
export const DROP_ORDER=Object.freeze(['mesh','light','distortion','secondary-sprite','secondary','primary']);

/** Photosensitivity limits (2.7 rule 9). `luminanceCap` is the largest full-screen flash a screen
 *  layer may ask for, as a 0..1 additive white level; the kit clamps to it again at run time and
 *  refuses a fourth large flash inside any `windowTicks`. */
export const FLASH=Object.freeze({perSecond:3,windowTicks:60,luminanceCap:.3,reducedCap:.08,largeFrom:.1});

/** One effect at 100%: what a single effect may cost on a phone at High. */
export const BASE_BUDGET=Object.freeze({particles:120,overdraw:1.2});
/** Pool sizes at 100%. The kit allocates these once, scaled by the tier. */
export const BASE_POOL=Object.freeze({sprites:1024,flats:48,beams:16,ribbons:12,effects:48});
/** Per-tier budgets (5.5). `pct` scales BASE_BUDGET and the sprite pool; `lights`, `meshes`
 *  (mesh particles per effect), `distortion` and `soft` (depth-faded particles) are hard gates. */
export const TIERS=Object.freeze({
 'phone-high':    Object.freeze({device:'phone',  pct:1,   lights:2,meshes:12,distortion:true, soft:false}),
 'phone-balanced':Object.freeze({device:'phone',  pct:.6,  lights:1,meshes:6, distortion:false,soft:false}),
 'phone-saver':   Object.freeze({device:'phone',  pct:.35, lights:0,meshes:0, distortion:false,soft:false}),
 'desktop-ultra': Object.freeze({device:'desktop',pct:2,   lights:6,meshes:48,distortion:true, soft:true}),
 'desktop-high':  Object.freeze({device:'desktop',pct:1.5, lights:4,meshes:32,distortion:true, soft:true}),
 'desktop-balanced':Object.freeze({device:'desktop',pct:1, lights:2,meshes:16,distortion:true, soft:true}),
 'desktop-low':   Object.freeze({device:'desktop',pct:.6,  lights:1,meshes:8, distortion:false,soft:false})
});
export const TIER_NAMES=Object.freeze(Object.keys(TIERS));
/** The tier for a stored quality setting (src/settings.js: auto|ultra|high|balanced|saver).
 *  Auto starts at the 100% row of its device; the host steps down with `fx.setTier`.
 *  @param {string} quality @param {boolean} touch */
export function tierFor(quality,touch){
 if(touch)return quality==='saver'?'phone-saver':quality==='balanced'?'phone-balanced':'phone-high';
 return quality==='ultra'?'desktop-ultra':quality==='high'?'desktop-high':quality==='saver'||quality==='low'?'desktop-low':'desktop-balanced';
}
/** @param {string} tier */
export function budget(tier){
 const t=TIERS[/** @type {keyof typeof TIERS} */(tier)];
 if(!t)throw Error('Unknown effect tier '+tier);
 return {particles:Math.round(BASE_BUDGET.particles*t.pct),overdraw:+(BASE_BUDGET.overdraw*t.pct).toFixed(4),
  lights:t.lights,meshes:t.meshes,distortion:t.distortion,soft:t.soft,pct:t.pct};
}

const AMBER=0xffa53c,RED=0xff2a44,CYAN=0x58f0ff,GOLD=0xffd25a,WHITE=0xffffff,EMBER=0xff7a2a,SMOKE=0x2a2420,VIOLET=0xc58cff,ICE=0x9fe8ff;

// The three ground telegraphs share one timeline: a thin outline for the whole lead, a low fill
// that grows toward the release, amber until the last nine ticks, then red. The release itself
// belongs to the attack's own effect; the telegraph only pops its outline and fades.
const telegraph=(/** @type {string} */shape,/** @type {object} */defaults,/** @type {number} */overdraw)=>({
 runtime:['planet'],meaning:'outline',peak:14,
 defaults:{color:AMBER,color2:RED,ticks:26,...defaults},
 layers:[
  {id:'outline',kind:'decal',role:'meaning',shape,telegraph:true,at:0,life:0,fill:'span',mode:'fill',hot:9,linger:6,
   color:'param',colorHot:'param2',byRadius:true,radius:1,edge:.085,alpha:1,max:1,overdraw},
  {id:'warn',kind:'cue',at:0,sound:'telegraph.warn',haptic:null},
  {id:'hot',kind:'cue',from:'span',at:-9,sound:'telegraph.hot',haptic:[1]}
 ]});

/** The first effects. Parameters (position, direction, scale, colour, radius, span) come from the event. */
export const EFFECTS={
 'ground.telegraph.circle':telegraph('circle',{radius:3},.05),
 // position is the attacker, direction the yaw, length the reach, radius the half width.
 'ground.telegraph.lane':telegraph('lane',{radius:1.05,length:9},.04),
 // radius is the reach, half the half angle of the arc.
 'ground.telegraph.cone':telegraph('cone',{radius:4.4,half:.95},.04),

 'ground.melee.slash':{runtime:['planet'],meaning:'arc',peak:4,
  defaults:{color:CYAN,color2:WHITE,radius:2.4,half:1.05},
  layers:[
   {id:'arc',kind:'ribbon',role:'meaning',mode:'arc',at:0,life:10,sweep:5,byRadius:true,radius:.8,width:[.5,.06],height:.44,gain:1.5,
    color:'param',colorEnd:'param',white:.8,max:1,overdraw:.03},
   {id:'sparks',kind:'sprite',role:'secondary',at:2,life:0,burst:8,tex:'spark',dir:'cone',spread:1.1,speed:[.1,.24],drag:.08,gravity:-.004,
    age:[6,12],size:[.34,.08],stretch:2.2,height:1,color:'param2',colorEnd:'param',max:8,overdraw:.004},
   {id:'edge',kind:'light',role:'secondary',at:1,life:6,color:'param',intensity:1,distance:5,height:1.2,max:1,overdraw:0},
   {id:'kick',kind:'camera',at:3,trauma:.08,zoom:0,hitStop:0},
   {id:'swing',kind:'cue',at:0,sound:'blade.swing',haptic:null}
  ]},

 // position is the muzzle, `to` the target; the span is the flight time. Parts let a runtime that
 // owns the projectile fire only the muzzle or only the impact.
 'ground.bolt':{runtime:['planet'],meaning:'trail',peak:12,motion:{type:'travel'},
  defaults:{color:0xffb060,color2:EMBER,ticks:16,length:12,radius:.8},
  layers:[
   {id:'flare',kind:'sprite',part:'muzzle',role:'primary',at:0,life:0,burst:1,tex:'flare',age:[4,5],size:[1.5,.5],height:0,color:'param',white:.9,max:1,overdraw:.004},
   {id:'trail',kind:'ribbon',part:'trail',role:'meaning',mode:'trail',at:0,life:0,fill:'span',trail:5,width:[.3,.02],color:'param',colorEnd:'param2',white:.9,max:1,overdraw:.01},
   {id:'head',kind:'sprite',part:'trail',role:'primary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'dot',age:[2,3],size:[.7,.4],color:'param',white:1,max:3,overdraw:.004},
   {id:'pop',kind:'sprite',part:'impact',role:'primary',from:'span',at:0,life:0,burst:1,tex:'glint',age:[5,6],size:[.6,2.2],color:'param',white:.8,max:1,overdraw:.008},
   {id:'sparks',kind:'sprite',part:'impact',role:'secondary',from:'span',at:0,life:0,burst:9,tex:'spark',dir:'back',spread:1.3,speed:[.08,.22],drag:.07,gravity:-.004,
    age:[7,13],size:[.3,.06],stretch:2.4,color:'param',colorEnd:'param2',max:9,overdraw:.004},
   {id:'ring',kind:'shockwave',part:'impact',role:'secondary',from:'span',at:0,life:9,byRadius:true,radius:[.2,1],thickness:.1,color:'param',max:1,overdraw:.006},
   {id:'glow',kind:'light',part:'impact',role:'secondary',from:'span',at:0,life:7,color:'param',intensity:3,distance:6,height:.6,max:1,overdraw:0},
   {id:'fire',kind:'cue',part:'muzzle',at:0,sound:'bolt.fire',haptic:null},
   {id:'hit',kind:'cue',part:'impact',from:'span',at:0,sound:'bolt.hit',haptic:null}
  ]},

 // An arcing shell: the span is the flight time, radius the blast radius at `to`.
 'ground.mortar':{runtime:['planet'],meaning:'ring',peak:44,motion:{type:'arc',height:6.5},
  defaults:{color:0xffb060,color2:EMBER,ticks:40,length:10,radius:2.4},
  layers:[
   {id:'shell',kind:'ribbon',part:'shell',role:'primary',mode:'trail',at:0,life:0,fill:'span',trail:9,width:[.34,.03],color:'param',colorEnd:'param2',white:.7,max:1,overdraw:.012},
   {id:'head',kind:'sprite',part:'shell',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'dot',age:[2,3],size:[.8,.5],color:'param',white:1,max:3,overdraw:.004},
   {id:'ring',kind:'shockwave',part:'impact',role:'meaning',from:'span',at:0,life:14,byRadius:true,radius:[.25,1],thickness:.07,color:'param',max:1,overdraw:.02},
   {id:'blast',kind:'flipbook',part:'impact',role:'primary',from:'span',at:0,life:0,burst:3,sheet:'blast',byRadius:true,scatter:.3,height:.25,dir:'up',speed:[.004,.012],
    age:[20,28],size:[.75,1.25],color:0xffc878,colorEnd:SMOKE,blend:[0,.85],white:.9,spin:.01,max:3,overdraw:.12},
   {id:'sparks',kind:'sprite',part:'impact',role:'secondary',from:'span',at:0,life:0,burst:14,tex:'spark',dir:'hemi',speed:[.1,.3],drag:.05,gravity:-.006,
    age:[10,20],size:[.34,.06],stretch:2.4,height:.2,color:WHITE,colorEnd:'param2',max:14,overdraw:.006},
   {id:'dust',kind:'sprite',part:'impact',role:'secondary',from:'span',at:1,life:0,burst:7,tex:'smoke',dir:'ring',byRadius:true,ringR:.35,speed:[.012,.03],drag:.06,lift:.2,
    age:[24,36],size:[.5,1.1],height:.12,color:0x8a7460,colorEnd:0x3a322c,blend:[.9,1],alpha:.5,spin:.02,max:7,overdraw:.07},
   {id:'debris',kind:'mesh',part:'impact',role:'secondary',from:'span',at:0,life:0,burst:8,dir:'hemi',speed:[.1,.24],drag:.01,gravity:-.012,age:[26,40],size:[.14,.3],height:.2,
    color:0x4a4038,glow:.25,max:8,overdraw:.004},
   {id:'glow',kind:'light',part:'impact',role:'secondary',from:'span',at:0,life:12,color:'param',intensity:7,distance:11,height:1.2,max:1,overdraw:0},
   {id:'scorch',kind:'decal',part:'impact',role:'secondary',from:'span',at:1,life:240,shape:'scorch',byRadius:true,radius:.8,color:0x0c0907,alpha:.62,max:1,overdraw:.04},
   {id:'shake',kind:'camera',part:'impact',from:'span',at:0,trauma:.34,zoom:0,hitStop:0},
   {id:'launch',kind:'cue',part:'shell',at:0,sound:'mortar.launch',haptic:null},
   {id:'land',kind:'cue',part:'impact',from:'span',at:0,sound:'mortar.land',haptic:[2,1,3]}
  ]},

 // The body of a charging guard, from `position` to `to` over the span.
 'ground.charge.streak':{runtime:['planet'],meaning:'streak',peak:9,motion:{type:'travel'},
  defaults:{color:AMBER,color2:RED,ticks:14,length:9,radius:1},
  layers:[
   {id:'streak',kind:'ribbon',role:'meaning',mode:'trail',at:0,life:0,fill:'span',trail:8,width:[1.1,.1],flat:true,height:.25,gain:1.6,color:'param2',colorEnd:'param',white:.35,max:1,overdraw:.04},
   {id:'lines',kind:'sprite',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',rate:2,tex:'streak',dir:'back',spread:.12,speed:[.05,.12],scatter:.5,height:.9,
    age:[5,9],size:[1.5,.5],stretch:1,color:'param',white:.6,max:18,overdraw:.03},
   {id:'dust',kind:'sprite',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'smoke',dir:'up',spread:.8,speed:[.008,.02],scatter:.45,height:.15,
    age:[16,26],size:[.5,1.3],color:0x8a7460,colorEnd:0x3a322c,blend:[.9,1],alpha:.45,spin:.02,max:26,overdraw:.09},
   {id:'rush',kind:'cue',at:0,sound:'guard.charge',haptic:null}
  ]},

 'ground.leap.land':{runtime:['planet'],meaning:'ring',peak:4,
  defaults:{color:AMBER,color2:RED,radius:3},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:16,byRadius:true,radius:[.2,1],thickness:.06,color:'param2',max:1,overdraw:.02},
   {id:'echo',kind:'shockwave',role:'secondary',at:3,life:18,byRadius:true,radius:[.15,.72],thickness:.04,color:'param',max:1,overdraw:.012},
   {id:'cracks',kind:'decal',role:'primary',at:0,life:170,shape:'crack',blend:[.1,1],byRadius:true,radius:.92,color:'param',colorHot:0x150b08,alpha:.9,max:1,overdraw:.04},
   {id:'dust',kind:'sprite',role:'secondary',at:0,life:0,burst:12,tex:'smoke',dir:'ring',byRadius:true,ringR:.3,speed:[.02,.045],drag:.07,lift:.12,
    age:[22,36],size:[.3,.6],height:.06,color:0x8a7460,colorEnd:0x3a322c,blend:[.9,1],alpha:.5,spin:.02,max:12,overdraw:.1},
   {id:'debris',kind:'mesh',role:'secondary',at:0,life:0,burst:10,dir:'hemi',speed:[.1,.26],drag:.01,gravity:-.012,age:[26,42],size:[.14,.32],height:.2,
    color:0x4a4038,glow:.2,max:10,overdraw:.005},
   {id:'glow',kind:'light',role:'secondary',at:0,life:10,color:'param',intensity:6,distance:10,height:1,max:1,overdraw:0},
   {id:'shake',kind:'camera',at:0,trauma:.45,zoom:.02,hitStop:0},
   {id:'land',kind:'cue',at:0,sound:'elite.land',haptic:[3,1,2]}
  ]},

 'pilot.dodge':{runtime:['planet'],meaning:'streak',peak:6,motion:{type:'travel'},
  defaults:{color:CYAN,color2:WHITE,ticks:8,length:4.5,radius:1.15},
  layers:[
   {id:'streak',kind:'ribbon',role:'meaning',mode:'trail',at:0,life:0,fill:'span',trail:8,width:[.62,.04],height:.9,color:'param',colorEnd:'param',white:.6,max:1,overdraw:.02},
   {id:'ghost',kind:'sprite',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'dot',height:.95,age:[7,10],size:[1.25,.5],color:'param',alpha:.45,white:.2,max:10,overdraw:.03},
   {id:'puff',kind:'sprite',role:'secondary',at:0,life:0,burst:5,tex:'smoke',dir:'back',spread:1,speed:[.01,.035],height:.12,drag:.06,
    age:[14,22],size:[.4,1],color:0x8a8f98,colorEnd:0x3a3d44,blend:[.9,1],alpha:.4,max:5,overdraw:.02},
   {id:'whoosh',kind:'cue',at:0,sound:'pilot.dodge',haptic:[1]}
  ]},

 'pilot.pulse':{runtime:['planet'],meaning:'ring',peak:8,
  defaults:{color:CYAN,color2:WHITE,radius:5,ticks:16},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:0,fill:'span',byRadius:true,radius:[.08,1],thickness:.05,color:'param',max:1,overdraw:.03},
   {id:'echo',kind:'shockwave',role:'secondary',at:4,life:16,byRadius:true,radius:[.05,.8],thickness:.03,color:'param',max:1,overdraw:.02},
   {id:'core',kind:'sprite',role:'primary',at:0,life:0,burst:1,tex:'dot',byRadius:true,height:.2,age:[8,9],size:[.7,.15],color:'param',white:.9,max:1,overdraw:.03},
   {id:'motes',kind:'sprite',role:'secondary',at:0,life:0,burst:22,tex:'spark',dir:'ring',byRadius:true,ringR:.1,speed:[.045,.06],drag:.03,height:.18,
    age:[12,18],size:[.07,.02],stretch:2,color:'param2',colorEnd:'param',max:22,overdraw:.01},
   {id:'bend',kind:'distortion',role:'secondary',at:0,life:14,byRadius:true,radius:[.1,1],strength:.018,max:1,overdraw:.05},
   {id:'glow',kind:'light',role:'secondary',at:0,life:12,color:'param',intensity:6,distance:12,height:1.4,max:1,overdraw:0},
   {id:'kick',kind:'camera',at:0,trauma:.2,zoom:.012,hitStop:0},
   {id:'veil',kind:'screen',at:0,life:14,flash:0,vignette:.25,fringe:0,speedLines:0},
   {id:'burst',kind:'cue',at:0,sound:'pilot.pulse',haptic:[2,1,2]}
  ]},

 // One effect for every surface: the material picks the colours (spawn parameter `variant`).
 'hit.spark':{runtime:['planet','flight','race'],meaning:'flash',peak:2,
  defaults:{color:0xffd9a0,color2:0xff8a30,radius:1},
  variants:{metal:{color:0xffd9a0,color2:0xff8a30},organic:{color:0xb6ff6a,color2:0x2f7a2a},shield:{color:0x9fe0ff,color2:0x3a7dff},
   rock:{color:0xe2cdb0,color2:0x8a6a48},energy:{color:0xf0b0ff,color2:0x8a4cff}},
  layers:[
   {id:'flash',kind:'sprite',role:'meaning',at:0,life:0,burst:1,tex:'glint',age:[4,5],size:[.5,1.5],color:'param',white:.9,rot:.6,max:1,overdraw:.006},
   {id:'sparks',kind:'sprite',role:'secondary',at:0,life:0,burst:10,tex:'spark',dir:'back',spread:1,speed:[.1,.3],drag:.07,gravity:-.006,
    age:[6,13],size:[.3,.06],stretch:2.6,color:'param',colorEnd:'param2',max:10,overdraw:.004},
   {id:'chips',kind:'mesh',role:'secondary',at:0,life:0,burst:4,dir:'back',spread:1.2,speed:[.06,.16],drag:.01,gravity:-.012,age:[18,28],size:[.07,.14],
    color:'param2',glow:.5,max:4,overdraw:.002},
   {id:'glow',kind:'light',role:'secondary',at:0,life:5,color:'param',intensity:2,distance:4,height:.2,max:1,overdraw:0},
   {id:'stop',kind:'camera',at:0,trauma:.06,zoom:0,hitStop:2},
   {id:'hit',kind:'cue',at:0,sound:'hit',haptic:[1]}
  ]},

 'death.small':{runtime:['planet','flight'],meaning:'blast',peak:5,
  defaults:{color:0xffb060,color2:EMBER,radius:1},
  layers:[
   {id:'blast',kind:'flipbook',role:'meaning',at:0,life:0,burst:1,sheet:'blast',byRadius:true,age:[18,22],size:[2,3.2],color:'param',colorEnd:SMOKE,blend:[0,.8],white:.6,max:1,overdraw:.03},
   {id:'sparks',kind:'sprite',role:'secondary',at:0,life:0,burst:8,tex:'spark',dir:'sphere',speed:[.08,.22],drag:.06,age:[8,15],size:[.3,.06],stretch:2.4,color:WHITE,colorEnd:'param2',max:8,overdraw:.004},
   {id:'ring',kind:'shockwave',role:'secondary',at:1,life:10,byRadius:true,radius:[.3,1.5],thickness:.08,color:'param',max:1,overdraw:.008},
   {id:'glow',kind:'light',role:'secondary',at:0,life:8,color:'param',intensity:3,distance:6,height:.5,max:1,overdraw:0},
   {id:'pop',kind:'cue',at:0,sound:'death.small',haptic:null}
  ]},

 'death.medium':{runtime:['planet','flight'],meaning:'blast',peak:7,
  defaults:{color:0xffb060,color2:EMBER,radius:1.6},
  layers:[
   {id:'blast',kind:'flipbook',role:'meaning',at:0,life:0,burst:3,sheet:'blast',byRadius:true,scatter:.4,age:[20,28],size:[1.5,2.6],color:'param',colorEnd:SMOKE,blend:[0,.85],white:.6,spin:.01,max:3,overdraw:.09},
   {id:'core',kind:'sprite',role:'primary',at:0,life:0,burst:1,tex:'dot',byRadius:true,age:[5,6],size:[2.6,.8],color:'param',white:1,alpha:.8,max:1,overdraw:.03},
   {id:'sparks',kind:'sprite',role:'secondary',at:0,life:0,burst:16,tex:'spark',dir:'sphere',speed:[.1,.3],drag:.05,age:[10,20],size:[.34,.06],stretch:2.4,color:WHITE,colorEnd:'param2',max:16,overdraw:.008},
   {id:'smoke',kind:'sprite',role:'secondary',at:4,life:0,burst:4,tex:'smoke',dir:'sphere',byRadius:true,scatter:.3,speed:[.004,.012],drag:.04,age:[30,44],size:[.7,1.5],
    color:0x4a3c34,colorEnd:0x16110e,blend:[.9,1],alpha:.5,spin:.02,max:4,overdraw:.07},
   {id:'ring',kind:'shockwave',role:'secondary',at:1,life:13,byRadius:true,radius:[.3,1.7],thickness:.06,color:'param',max:1,overdraw:.014},
   {id:'debris',kind:'mesh',role:'secondary',at:0,life:0,burst:6,dir:'sphere',speed:[.08,.22],drag:.01,gravity:-.01,age:[26,40],size:[.12,.28],color:0x4a4440,glow:.4,max:6,overdraw:.003},
   {id:'glow',kind:'light',role:'secondary',at:0,life:11,color:'param',intensity:6,distance:10,height:.8,max:1,overdraw:0},
   {id:'shake',kind:'camera',at:0,trauma:.2,zoom:0,hitStop:0},
   {id:'boom',kind:'cue',at:0,sound:'death.medium',haptic:[2]}
  ]},

 'death.large':{runtime:['planet','flight'],meaning:'blast',peak:9,
  defaults:{color:0xffb060,color2:EMBER,radius:2.6},
  layers:[
   {id:'blast',kind:'flipbook',role:'meaning',at:0,life:0,burst:3,repeat:{count:2,every:6,scatter:.35},sheet:'blast',byRadius:true,scatter:.3,age:[24,32],size:[1.2,2.1],
    color:'param',colorEnd:SMOKE,blend:[0,.85],white:.6,spin:.01,max:6,overdraw:.2},
   {id:'core',kind:'sprite',role:'primary',at:0,life:0,burst:1,tex:'dot',byRadius:true,age:[6,7],size:[2.8,.9],color:'param',white:1,alpha:.8,max:1,overdraw:.07},
   {id:'sparks',kind:'sprite',role:'secondary',at:0,life:0,burst:28,tex:'spark',dir:'sphere',speed:[.12,.36],drag:.045,age:[12,26],size:[.38,.07],stretch:2.4,color:WHITE,colorEnd:'param2',max:28,overdraw:.014},
   {id:'smoke',kind:'sprite',role:'secondary',at:5,life:0,burst:8,tex:'smoke',dir:'sphere',byRadius:true,scatter:.4,speed:[.004,.012],drag:.04,age:[36,54],size:[.6,1.3],
    color:0x4a3c34,colorEnd:0x16110e,blend:[.9,1],alpha:.5,spin:.02,max:8,overdraw:.2},
   {id:'ring',kind:'shockwave',role:'primary',at:1,life:16,byRadius:true,radius:[.3,1.9],thickness:.045,color:'param',max:1,overdraw:.03},
   {id:'echo',kind:'shockwave',role:'secondary',at:7,life:18,byRadius:true,radius:[.2,1.4],thickness:.03,color:'param2',max:1,overdraw:.02},
   {id:'debris',kind:'mesh',role:'secondary',at:0,life:0,burst:12,dir:'sphere',speed:[.08,.26],drag:.01,gravity:-.01,age:[30,48],size:[.14,.36],color:0x4a4440,glow:.4,max:12,overdraw:.008},
   {id:'bend',kind:'distortion',role:'secondary',at:0,life:14,byRadius:true,radius:[.2,1.8],strength:.02,max:1,overdraw:.06},
   {id:'glow',kind:'light',role:'secondary',at:0,life:14,color:'param',intensity:7,distance:16,height:1,max:1,overdraw:0},
   {id:'shake',kind:'camera',at:0,trauma:.5,zoom:.02,hitStop:3},
   {id:'flash',kind:'screen',at:0,life:8,flash:.14,vignette:0,fringe:0,speedLines:0},
   {id:'boom',kind:'cue',at:0,sound:'death.large',haptic:[3,1,3]}
  ]},

 // Flight weapons. position is the muzzle, `to` where the shot ends; the span is the flight time.
 'flight.blaster':{runtime:['flight'],meaning:'trail',peak:8,motion:{type:'travel'},
  defaults:{color:0x7fe9ff,color2:0x2a8cff,ticks:14,length:14,radius:.7},
  layers:[
   {id:'flare',kind:'sprite',part:'muzzle',role:'primary',at:0,life:0,burst:1,tex:'flare',age:[3,4],size:[1.7,.6],color:'param',white:1,max:1,overdraw:.004},
   {id:'spit',kind:'sprite',part:'muzzle',role:'secondary',at:0,life:0,burst:4,tex:'spark',dir:'cone',spread:.5,speed:[.12,.28],drag:.1,age:[4,8],size:[.26,.05],stretch:2.4,color:WHITE,colorEnd:'param',max:4,overdraw:.002},
   {id:'trail',kind:'ribbon',part:'trail',role:'meaning',mode:'trail',at:0,life:0,fill:'span',trail:4,width:[.3,.03],color:'param',colorEnd:'param2',white:1,max:1,overdraw:.008},
   {id:'head',kind:'sprite',part:'trail',role:'primary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'dot',age:[2,3],size:[.62,.4],color:'param',white:1,max:3,overdraw:.003},
   {id:'pop',kind:'sprite',part:'impact',role:'primary',from:'span',at:0,life:0,burst:1,tex:'glint',age:[4,5],size:[.5,1.9],color:'param',white:.9,rot:.4,max:1,overdraw:.006},
   {id:'sparks',kind:'sprite',part:'impact',role:'secondary',from:'span',at:0,life:0,burst:8,tex:'spark',dir:'back',spread:1.2,speed:[.08,.24],drag:.07,age:[6,12],size:[.28,.05],stretch:2.4,color:WHITE,colorEnd:'param',max:8,overdraw:.004},
   {id:'ring',kind:'shockwave',part:'impact',role:'secondary',from:'span',at:0,life:8,byRadius:true,radius:[.2,1],thickness:.1,color:'param',max:1,overdraw:.004},
   {id:'muzzle',kind:'light',part:'muzzle',role:'secondary',at:0,life:4,color:'param',intensity:1.5,distance:5,height:.4,max:1,overdraw:0},
   {id:'fire',kind:'cue',part:'muzzle',at:0,sound:'blaster.fire',haptic:null},
   {id:'hit',kind:'cue',part:'impact',from:'span',at:0,sound:'blaster.hit',haptic:null}
  ]},

 // A held beam from position to `to`; the span is how long it is held.
 'flight.laser':{runtime:['flight'],meaning:'beam',peak:8,
  defaults:{color:0xff5a7a,color2:0xffd0a0,ticks:16,length:16,radius:.8},
  layers:[
   {id:'beam',kind:'beam',part:'beam',role:'meaning',at:0,life:0,fill:'span',width:.5,jitter:.05,scroll:.22,color:'param',white:1,max:1,overdraw:.03},
   {id:'flare',kind:'sprite',part:'muzzle',role:'primary',at:0,life:0,fill:'span',rate:.5,tex:'flare',age:[3,4],size:[1.7,1.1],color:'param',white:1,max:2,overdraw:.006},
   {id:'burn',kind:'sprite',part:'impact',role:'primary',anchor:'end',at:0,life:0,fill:'span',rate:.5,tex:'dot',age:[3,5],size:[1.3,.7],color:'param2',white:1,max:3,overdraw:.008},
   {id:'sparks',kind:'sprite',part:'impact',role:'secondary',anchor:'end',at:0,life:0,fill:'span',rate:1.5,tex:'spark',dir:'back',spread:1.3,speed:[.08,.26],drag:.07,
    age:[6,12],size:[.28,.05],stretch:2.4,color:'param2',colorEnd:'param',max:18,overdraw:.006},
   {id:'glow',kind:'light',part:'impact',role:'secondary',anchor:'end',at:0,life:0,fill:'span',color:'param',intensity:1.5,distance:7,height:.4,max:1,overdraw:0},
   {id:'hum',kind:'cue',part:'beam',at:0,sound:'laser.fire',haptic:null}
  ]},

 // The colour is the pickup's own (ammo, repair, shard, power).
 'pickup.collect':{runtime:['flight','planet','race'],meaning:'burst',peak:5,
  defaults:{color:0x6fffd0,color2:WHITE,radius:1.2},
  layers:[
   {id:'burst',kind:'sprite',role:'meaning',at:0,life:0,burst:10,tex:'glint',dir:'ring',byRadius:true,ringR:.25,speed:[.03,.07],drag:.08,lift:.5,
    age:[12,20],size:[.42,.1],color:'param2',colorEnd:'param',white:.6,spin:.08,max:10,overdraw:.012},
   {id:'core',kind:'sprite',role:'primary',at:0,life:0,burst:1,tex:'dot',byRadius:true,age:[7,8],size:[1.6,.3],color:'param',white:.8,max:1,overdraw:.01},
   {id:'ring',kind:'shockwave',role:'secondary',at:0,life:12,byRadius:true,radius:[.2,1.1],thickness:.07,color:'param',max:1,overdraw:.006},
   {id:'chime',kind:'cue',at:0,sound:'pickup.collect',haptic:[1]}
  ]},

 'shield.up':{runtime:['flight','planet','race'],meaning:'ring',peak:7,
  defaults:{color:0x6fd8ff,color2:WHITE,radius:1.6},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:16,byRadius:true,radius:[1.5,1],thickness:.09,color:'param',max:1,overdraw:.012},
   {id:'cells',kind:'sprite',role:'primary',at:1,life:0,burst:10,tex:'hex',dir:'ring',byRadius:true,ringR:.92,speed:[0,.002],
    age:[14,22],size:[.5,.42],color:'param',colorEnd:'param',white:.5,fadeIn:.25,max:10,overdraw:.03},
   {id:'bubble',kind:'sprite',role:'secondary',at:0,life:0,burst:1,tex:'ring',byRadius:true,age:[18,20],size:[2.9,2.3],color:'param',white:.3,alpha:.55,fadeIn:.2,max:1,overdraw:.02},
   {id:'motes',kind:'sprite',role:'secondary',at:2,life:0,burst:8,tex:'spark',dir:'ring',byRadius:true,ringR:1,speed:[.004,.012],lift:1,age:[14,22],size:[.12,.03],color:'param2',colorEnd:'param',max:8,overdraw:.003},
   {id:'glow',kind:'light',role:'secondary',at:0,life:12,color:'param',intensity:3,distance:7,height:.6,max:1,overdraw:0},
   {id:'up',kind:'cue',at:0,sound:'shield.up',haptic:[1,1,1]}
  ]},

 // A boss comes apart over two and a half seconds: cracks, a chain of explosions walking across
 // the hull, then one capped flash, a thin ring and debris. radius is the boss's half size.
 'boss.death':{runtime:['flight','planet'],meaning:'ring',peak:116,
  defaults:{color:0xffb060,color2:EMBER,radius:3.2},
  layers:[
   {id:'cracks',kind:'decal',role:'primary',at:0,life:112,shape:'crack',blend:[0,0],grow:.35,byRadius:true,radius:1.05,color:'param',colorHot:WHITE,alpha:1,max:1,overdraw:.05},
   {id:'chain',kind:'flipbook',role:'primary',at:6,life:0,burst:1,repeat:{count:9,every:11,scatter:.75},sheet:'blast',byRadius:true,age:[18,24],size:[.55,1],
    color:'param',colorEnd:SMOKE,blend:[0,.8],white:.9,max:3,overdraw:.08},
   {id:'pops',kind:'sprite',role:'secondary',at:6,life:0,burst:5,repeat:{count:9,every:11,scatter:.75},tex:'spark',dir:'sphere',speed:[.08,.24],drag:.06,
    age:[8,14],size:[.3,.06],stretch:2.4,color:WHITE,colorEnd:'param2',max:10,overdraw:.005},
   {id:'chainlight',kind:'light',role:'secondary',at:6,life:9,repeat:{count:9,every:11,scatter:.75},color:'param',intensity:5,distance:10,height:.8,max:1,overdraw:0},
   {id:'ring',kind:'shockwave',role:'meaning',at:110,life:22,byRadius:true,radius:[.3,2.8],thickness:.028,color:WHITE,max:1,overdraw:.04},
   {id:'final',kind:'flipbook',role:'primary',at:110,life:0,burst:5,sheet:'blast',byRadius:true,scatter:.5,age:[26,36],size:[1,1.9],
    color:'param',colorEnd:SMOKE,blend:[0,.85],white:1,spin:.01,max:5,overdraw:.24},
   {id:'core',kind:'sprite',role:'primary',at:110,life:0,burst:1,tex:'dot',byRadius:true,age:[7,8],size:[2.4,1],color:WHITE,white:1,alpha:.7,max:1,overdraw:.06},
   {id:'sparks',kind:'sprite',role:'secondary',at:110,life:0,burst:32,tex:'spark',dir:'sphere',speed:[.14,.4],drag:.04,age:[14,30],size:[.4,.07],stretch:2.4,color:WHITE,colorEnd:'param2',max:32,overdraw:.016},
   {id:'smoke',kind:'sprite',role:'secondary',at:116,life:0,burst:8,tex:'smoke',dir:'sphere',byRadius:true,scatter:.6,speed:[.004,.012],drag:.04,age:[40,60],size:[.6,1.3],
    color:0x4a3c34,colorEnd:0x16110e,blend:[.9,1],alpha:.5,spin:.02,max:8,overdraw:.22},
   {id:'debris',kind:'mesh',role:'secondary',at:110,life:0,burst:12,dir:'sphere',speed:[.08,.3],drag:.008,gravity:-.008,age:[40,64],size:[.2,.46],color:0x4a4440,glow:.45,max:12,overdraw:.008},
   {id:'bend',kind:'distortion',role:'secondary',at:110,life:18,byRadius:true,radius:[.3,2.4],strength:.024,max:1,overdraw:.08},
   {id:'glow',kind:'light',role:'secondary',at:110,life:18,color:'param',intensity:8,distance:22,height:1.2,max:1,overdraw:0},
   {id:'rumble',kind:'camera',at:6,trauma:.22,zoom:0,hitStop:0},
   {id:'rumble2',kind:'camera',at:60,trauma:.28,zoom:0,hitStop:0},
   {id:'shake',kind:'camera',at:110,trauma:.75,zoom:.03,hitStop:4},
   {id:'flash',kind:'screen',at:110,life:10,flash:.2,vignette:0,fringe:.3,speedLines:0},
   {id:'veil',kind:'screen',at:0,life:110,flash:0,vignette:.3,fringe:0,speedLines:0},
   {id:'groan',kind:'cue',at:0,sound:'boss.break',haptic:[2,2,2,2,2]},
   {id:'boom',kind:'cue',at:110,sound:'boss.death',haptic:[6,2,4]}
  ]},

 // Held while a racer boosts: move the handle with the ship; the span is the boost length.
 'race.boost':{runtime:['race','flight'],meaning:'plume',peak:20,loop:true,
  defaults:{color:0x58d8ff,color2:WHITE,ticks:48,radius:1},
  layers:[
   {id:'plume',kind:'ribbon',role:'meaning',mode:'socket',at:0,life:0,fill:'span',trail:14,width:[.7,.06],color:'param2',colorEnd:'param',white:.8,max:1,overdraw:.03},
   {id:'jet',kind:'sprite',role:'primary',anchor:'follow',at:0,life:0,fill:'span',rate:2,tex:'dot',dir:'back',spread:.18,speed:[.1,.2],drag:.05,age:[6,11],size:[.75,.15],color:'param2',colorEnd:'param',white:.8,max:22,overdraw:.04},
   {id:'embers',kind:'sprite',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'spark',dir:'back',spread:.5,speed:[.12,.3],drag:.04,age:[8,16],size:[.26,.05],stretch:2.6,color:WHITE,colorEnd:'param',max:16,overdraw:.006},
   {id:'ignite',kind:'shockwave',role:'secondary',at:0,life:9,byRadius:true,radius:[.3,1.6],thickness:.08,color:'param',max:1,overdraw:.006},
   {id:'glow',kind:'light',role:'secondary',anchor:'follow',at:0,life:0,fill:'span',color:'param',intensity:1.2,distance:7,height:0,max:1,overdraw:0},
   {id:'kick',kind:'camera',at:0,trauma:.12,zoom:-.03,hitStop:0},
   {id:'rush',kind:'screen',at:0,life:0,fill:'span',flash:0,vignette:.12,fringe:.15,speedLines:.6},
   {id:'boost',kind:'cue',at:0,sound:'race.boost',haptic:[2,1,1]}
  ]},

 'race.emp':{runtime:['race','flight'],meaning:'ring',peak:7,
  defaults:{color:0x8ab4ff,color2:WHITE,radius:6},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:18,byRadius:true,radius:[.08,1],thickness:.05,color:'param',max:1,overdraw:.04},
   {id:'echo',kind:'shockwave',role:'secondary',at:4,life:18,byRadius:true,radius:[.05,.78],thickness:.03,color:'param2',max:1,overdraw:.03},
   {id:'arcs',kind:'beam',role:'primary',at:0,life:9,count:5,target:'ring',byRadius:true,reach:.62,width:.2,jitter:.36,scroll:.5,color:'param2',white:1,max:5,overdraw:.03},
   {id:'crackle',kind:'flipbook',role:'secondary',at:1,life:0,burst:4,sheet:'crackle',byRadius:true,scatter:.55,age:[10,14],size:[.34,.42],color:'param2',colorEnd:'param',white:.8,max:4,overdraw:.05},
   {id:'core',kind:'sprite',role:'primary',at:0,life:0,burst:1,tex:'dot',byRadius:true,age:[7,8],size:[.75,.15],color:'param',white:1,max:1,overdraw:.04},
   {id:'sparks',kind:'sprite',role:'secondary',at:0,life:0,burst:14,tex:'spark',dir:'ring',byRadius:true,ringR:.1,speed:[.03,.06],drag:.04,age:[10,18],size:[.06,.014],stretch:2.4,color:WHITE,colorEnd:'param',max:14,overdraw:.006},
   {id:'bend',kind:'distortion',role:'secondary',at:0,life:16,byRadius:true,radius:[.1,1],strength:.02,max:1,overdraw:.06},
   {id:'glow',kind:'light',role:'secondary',at:0,life:10,color:'param',intensity:8,distance:16,height:1,max:1,overdraw:0},
   {id:'jolt',kind:'camera',at:0,trauma:.3,zoom:0,hitStop:2},
   {id:'jam',kind:'screen',at:0,life:20,flash:.12,vignette:.1,fringe:.6,speedLines:0},
   {id:'zap',kind:'cue',at:0,sound:'race.emp',haptic:[1,1,1,1,3]}
  ]},

 // Streaks pouring past the camera along -direction: the wormhole pull, tunnel travel, hyperdrive.
 'warp.streak':{runtime:['flight','race','planet'],meaning:'streaks',peak:30,loop:true,
  defaults:{color:0x9fd8ff,color2:WHITE,ticks:60,radius:6},
  layers:[
   {id:'streaks',kind:'sprite',role:'meaning',at:0,life:0,fill:'span',rate:2,tex:'streak',dir:'back',spread:.02,byRadius:true,annulus:[.25,1],ahead:2.2,speed:[.2,.32],
    age:[12,18],size:[.35,.2],stretch:5,fadeIn:.2,color:'param2',colorEnd:'param',white:.7,max:36,overdraw:.1},
   {id:'motes',kind:'sprite',role:'secondary',at:0,life:0,fill:'span',rate:.5,tex:'dot',dir:'back',spread:.02,byRadius:true,annulus:[.1,1.1],ahead:2.2,speed:[.12,.2],
    age:[16,24],size:[.05,.03],fadeIn:.2,color:'param',max:24,overdraw:.006},
   {id:'lens',kind:'distortion',role:'secondary',at:0,life:0,fill:'span',byRadius:true,radius:[.5,.9],strength:.012,max:1,overdraw:.1},
   {id:'pull',kind:'camera',at:0,trauma:.1,zoom:.05,hitStop:0},
   {id:'rush',kind:'screen',at:0,life:0,fill:'span',flash:0,vignette:.2,fringe:.2,speedLines:.8},
   {id:'warp',kind:'cue',at:0,sound:'warp.streak',haptic:[1,1,1,1]}
  ]}
};
/** The first set, in catalogue order. */
export const FIRST_EFFECTS=Object.freeze(Object.keys(EFFECTS));

/** Simulation event name to effect name, one table per runtime. A value is an effect name
 *  (optionally 'name#part') or a function of the event that returns one, or null for no effect.
 *  These are the proposed tables of docs/abyss/EFFECT_KIT.md; nothing reads them until a runtime
 *  is moved onto the kit. */
export const EVENTS={
 planet:{
  // server/expedition-sim.js event(s,kind,x,z,radius,duration,from)
  pulse:'pilot.pulse',dodge:'pilot.dodge',slash:'ground.melee.slash',dashstrike:'pilot.dodge',
  impact:(/** @type {{hit?:boolean,radius:number}} */e)=>e.radius>=5?'death.large':e.hit?'hit.spark':'ground.mortar#impact',
  sweep:'ground.melee.slash',spark:'hit.spark',arc:'hit.spark',rail:'ground.bolt',surge:'pilot.pulse',
  salvage:'pickup.collect',shift:'shield.up',vent:'ground.leap.land',
  // enemy.warn.kind (the lead of an attack), drawn while warn.at is ahead of the tick
  'warn:charge':'ground.telegraph.lane','warn:sweep':'ground.telegraph.cone','warn:leap':'ground.telegraph.circle',
  'warn:mortar':'ground.telegraph.circle','warn:burst':'ground.telegraph.lane','warn:slam':'ground.telegraph.circle',
  // the release of each warned attack
  'release:charge':'ground.charge.streak','release:leap':'ground.leap.land','release:mortar':'ground.mortar','release:burst':'ground.bolt',
  defeat:(/** @type {{type?:string}} */e)=>e.type==='keeper'?'boss.death':e.type==='elite'?'death.large':e.type==='guard'?'death.medium':'death.small'
 },
 flight:{
  // src/render3d.js reads these from the simulation state it is given each frame
  'fire:blaster':'flight.blaster#muzzle','shot:blaster':'flight.blaster#trail','hit:blaster':'flight.blaster#impact',
  'fire:laser':'flight.laser','hit':'hit.spark',pickup:'pickup.collect',shield:'shield.up',
  kill:(/** @type {{size?:number}} */e)=>(e.size||0)>=110?'death.large':(e.size||0)>=60?'death.medium':'death.small',
  'boss:death':'boss.death',warp:'warp.streak',clear:'pilot.pulse'
 },
 race:{
  boost:'race.boost',hyperdrive:'warp.streak',emp:'race.emp',aegis:'shield.up',pod:'pickup.collect',scrape:'hit.spark',
  'tunnel:entry':'warp.streak'
 }
};
/** @param {'planet'|'flight'|'race'} runtime @param {string} name @param {object} [event] @returns {string|null} */
export function effectFor(runtime,name,event){
 const entry=/** @type {Record<string,any>} */(EVENTS[runtime])?.[name];
 return typeof entry==='function'?entry(event||{}):entry||null;
}

/** Span of an effect in ticks: the event's, or the definition's default, or 0.
 *  @param {any} def @param {number} [ticks] */
export function spanOf(def,ticks){return Math.max(0,Math.round(ticks??def.defaults?.ticks??0));}
/** First tick of a layer. @param {any} layer @param {number} span */
export function layerStart(layer,span){return Math.max(0,(layer.from==='span'?span:0)+(layer.at||0));}
/** Ticks a layer emits or shows. @param {any} layer @param {number} span */
export function layerLife(layer,span){
 const life=layer.fill==='span'?Math.max(1,span-(layer.at||0)):layer.life||0;
 return life+(layer.repeat?(layer.repeat.count-1)*layer.repeat.every:0);
}
/** Ticks until the last layer has stopped emitting (particles already out live on).
 *  @param {any} def @param {number} [ticks] */
export function lengthOf(def,ticks){
 const span=spanOf(def,ticks);let end=1;
 for(const l of def.layers)end=Math.max(end,layerStart(l,span)+layerLife(l,span)+(l.linger||0));
 return end;
}
/** Worst-case live count of one layer, from its own numbers. @param {any} layer @param {number} span */
export function worst(layer,span){
 if(!PARTICLES.has(layer.kind))return DRAWN.has(layer.kind)||layer.kind==='light'?layer.count||1:0;
 const oldest=layer.age[1];let n=0;
 if(layer.burst)n+=layer.burst*(layer.repeat?Math.min(layer.repeat.count,Math.floor(oldest/layer.repeat.every)+1):1);
 if(layer.rate)n+=Math.ceil(layer.rate*Math.min(oldest,layer.fill==='span'?Math.max(1,span-(layer.at||0)):layer.life||0));
 return n;
}
/** What an effect (or a fitted effect) costs. @param {any} def */
export function cost(def){
 let particles=0,meshes=0,overdraw=0,lights=0,distortion=0;
 for(const l of def.layers){
  if(PARTICLES.has(l.kind))particles+=l.max;
  if(l.kind==='mesh')meshes+=l.max;
  if(l.kind==='light')lights+=l.max;
  if(l.kind==='distortion')distortion+=l.max;
  if(DRAWN.has(l.kind))overdraw+=l.overdraw;
 }
 return {particles,meshes,overdraw:+overdraw.toFixed(4),lights,distortion,layers:def.layers.length};
}
const TIME_FIELDS=['at','life','sweep','trail','hot','linger'];
const BAD_UNIT=/(ms|millis|seconds|secs|frames|fps|duration)$/i;
/** Problems with one definition; an empty list means it is valid. @param {string} name @param {any} def @returns {string[]} */
export function validate(name,def){
 const bad=[],say=(/** @type {string} */m)=>bad.push(name+': '+m);
 if(!def||!Array.isArray(def.layers)||!def.layers.length){say('no layers');return bad;}
 if(!Array.isArray(def.runtime)||!def.runtime.length)say('no runtime');
 if(!Number.isInteger(def.peak)||def.peak<0)say('peak is not a whole tick');
 if(def.defaults?.ticks!==undefined&&!Number.isInteger(def.defaults.ticks))say('defaults.ticks is not a whole tick');
 const span=spanOf(def),ids=new Set();let meaning=null,flashes=0;
 for(const l of def.layers){
  const at=l.id||'?';
  if(!l.id||ids.has(l.id))say('layer id missing or repeated: '+at);
  ids.add(l.id);
  if(!LAYER_KINDS.includes(l.kind)){say(at+' has unknown kind '+l.kind);continue;}
  for(const key of Object.keys(l))if(BAD_UNIT.test(key))say(at+'.'+key+' is not a tick field');
  for(const key of TIME_FIELDS)if(l[key]!==undefined&&!Number.isInteger(l[key]))say(at+'.'+key+' is not a whole tick');
  if(!Number.isInteger(l.at))say(at+' has no start tick');
  if((l.at<0&&l.from!=='span')||(l.from==='span'&&span+l.at<0))say(at+' starts before the effect');
  if(l.from!==undefined&&l.from!=='span')say(at+'.from must be "span"');
  if(l.fill!==undefined&&l.fill!=='span')say(at+'.fill must be "span"');
  if(l.fill==='span'&&!span)say(at+' fills a span the effect does not have');
  if(l.repeat&&(!Number.isInteger(l.repeat.count)||!Number.isInteger(l.repeat.every)||l.repeat.count<1||l.repeat.every<1))say(at+'.repeat is not in whole ticks');
  if(l.part!==undefined&&typeof l.part!=='string')say(at+'.part is not a name');
  if(PARTICLES.has(l.kind)){
   if(!Array.isArray(l.age)||!Number.isInteger(l.age[0])||!Number.isInteger(l.age[1])||l.age[0]<1||l.age[1]<l.age[0])say(at+'.age is not a range of whole ticks');
   if(!l.burst&&!l.rate)say(at+' emits nothing');
   if(l.kind==='flipbook'&&!l.sheet)say(at+' names no sheet');
   if(!Array.isArray(l.size))say(at+'.size is not [start,end]');
  }
  if(DRAWN.has(l.kind)||l.kind==='light'){
   if(!Number.isInteger(l.max)||l.max<1)say(at+' declares no worst-case count');
   else if(Array.isArray(l.age)||!PARTICLES.has(l.kind)){if(l.max<worst(l,span))say(at+' declares max '+l.max+' but can reach '+worst(l,span));}
   if(typeof l.overdraw!=='number'||l.overdraw<0)say(at+' declares no overdraw');
   if(l.kind!=='light'&&!['meaning','primary','secondary'].includes(l.role))say(at+' has no role');
  }
  if(DRAWN.has(l.kind)&&!PARTICLES.has(l.kind)&&l.fill!=='span'&&!(l.life>0))say(at+' has no life');
  if(l.kind==='decal'&&!['circle','lane','cone','scorch','crack'].includes(l.shape))say(at+' has unknown shape');
  if(l.kind==='decal'&&l.telegraph&&(l.mode!=='fill'&&l.mode!=='drain'))say(at+' is a telegraph with no fill mode');
  if(l.kind==='ribbon'&&!['arc','trail','socket'].includes(l.mode))say(at+' has unknown ribbon mode');
  if(l.kind==='ribbon'&&l.mode==='trail'&&!def.motion)say(at+' trails an effect that does not move');
  if(l.kind==='camera'&&![l.trauma,l.zoom,l.hitStop].every(v=>typeof v==='number'))say(at+' needs trauma, zoom and hitStop');
  if(l.kind==='camera'&&!Number.isInteger(l.hitStop))say(at+'.hitStop is not a whole tick');
  if(l.kind==='screen'){
   if(![l.flash,l.vignette,l.fringe,l.speedLines].every(v=>typeof v==='number'&&v>=0&&v<=1))say(at+' needs flash, vignette, fringe and speedLines in 0..1');
   if(l.flash>FLASH.luminanceCap)say(at+' flashes above the luminance cap');
   if(l.flash>=FLASH.largeFrom)flashes+=l.repeat?Math.min(l.repeat.count,Math.floor(FLASH.windowTicks/l.repeat.every)+1):1;
   if(l.fill!=='span'&&!(l.life>0))say(at+' has no life');
  }
  if(l.kind==='cue'){
   if(typeof l.sound!=='string'||!l.sound)say(at+' names no sound');
   if(l.haptic!==null&&!(Array.isArray(l.haptic)&&l.haptic.every(Number.isInteger)))say(at+'.haptic is not a pattern in whole ticks or null');
  }
  if(l.role==='meaning'){if(meaning)say('more than one meaning layer');meaning=l;}
 }
 if(flashes>FLASH.perSecond)say('asks for more than '+FLASH.perSecond+' large flashes');
 if(!meaning||meaning.id!==def.meaning)say('meaning does not name its meaning layer');
 else{
  if(!MEANING_KINDS.includes(meaning.kind))say('the meaning layer is a '+meaning.kind+', which a tier can remove');
  const least=budget('phone-saver'),alone=cost({layers:[meaning]});
  if(alone.particles>least.particles||alone.overdraw>least.overdraw)say('the meaning layer alone is over the smallest budget');
 }
 if(def.motion&&!['travel','arc'].includes(def.motion.type))say('unknown motion');
 if(def.peak>lengthOf(def)+60)say('peak is after the effect');
 return bad;
}
/** The group a layer belongs to when fitting. @param {any} l */
function dropGroup(l){
 if(l.role==='meaning'||!DRAWN.has(l.kind)&&l.kind!=='light')return null;
 if(l.kind==='mesh')return 'mesh';
 if(l.kind==='light')return 'light';
 if(l.kind==='distortion')return 'distortion';
 if(l.role==='secondary')return l.kind==='sprite'||l.kind==='flipbook'?'secondary-sprite':'secondary';
 return 'primary';
}
/** Fit an effect to a tier: drop layers in DROP_ORDER until it is inside the tier's budget.
 *  The meaning layer, camera, screen and cue layers are never dropped here.
 *  @param {any} def @param {string} tier @returns {any} a new definition with `dropped` (layer ids) and `tier` */
export function fit(def,tier){
 const cap=budget(tier),layers=def.layers.slice(),dropped=[];
 const over=()=>{
  const c=cost({layers});
  return {mesh:c.meshes>cap.meshes,light:c.lights>cap.lights,distortion:c.distortion>0&&!cap.distortion,
   any:c.particles>cap.particles||c.overdraw>cap.overdraw};
 };
 for(const group of DROP_ORDER){
  for(let i=layers.length-1;i>=0;i--){
   const o=over(),gate=group==='mesh'?o.mesh:group==='light'?o.light:group==='distortion'?o.distortion:false;
   if(!gate&&!o.any)break;
   if(dropGroup(layers[i])===group){dropped.push(layers[i].id);layers.splice(i,1);}
  }
 }
 return {...def,layers,dropped,tier};
}
/** The reduced-motion variant: no shake, no zoom, no speed lines or fringe, no flash above
 *  FLASH.reducedCap, calmer vignette. Hit-stop stays: it holds a pose, it does not move the view.
 *  @param {any} def @returns {any} */
export function reduce(def){
 return {...def,reduced:true,layers:def.layers.map((/** @type {any} */l)=>
  l.kind==='camera'?{...l,trauma:0,zoom:0}:
  l.kind==='screen'?{...l,flash:Math.min(l.flash,FLASH.reducedCap),vignette:Math.min(l.vignette,.15),fringe:0,speedLines:0}:l)};
}
/** Every problem in a table of definitions. @param {Record<string,any>} [table] */
export function validateAll(table=EFFECTS){return Object.entries(table).flatMap(([name,def])=>validate(name,def));}
