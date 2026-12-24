// The effect kit's renderer-independent half (directive V2.0, foundation 5.3).
//
// It owns every pool, the timeline of each live effect, the random numbers, the ribbons, the
// camera and screen values and the flash limiter, and writes plain typed arrays. A back end
// (Ondapulse orbit/src/fx/kit.ts on three/webgpu, SheeT src/fx/kit.js on WebGL) only wraps those
// arrays in GPU buffers and draws them. Like defs.js this file imports nothing from three and is
// carried byte for byte by both checkouts.
//
// Rules it keeps:
//   - Everything is allocated in createCore(). spawn(), move(), stop() and update() allocate nothing.
//   - Time is the simulation tick plus the render alpha. Emission happens on whole ticks, in tick
//     order, from a seed derived from the spawn, so two runs of the same events draw the same thing.
//   - Particles are written once, when they are born; the vertex shader moves them. The only
//     arrays rewritten every frame are the ribbons and the lights.
import {EFFECTS,TIERS,TIER_NAMES,BASE_POOL,FLASH,fit,reduce,spanOf} from './defs.js';

/** The generated sprite sheet: 8 x 8 cells (128 px each on desktop tiers, 64 px on phone tiers).
 *  Red is heat (drives colour), alpha is cover. */
export const ATLAS=Object.freeze({cols:8,
 frames:Object.freeze({blast:[0,36],dot:[36,1],spark:[37,1],streak:[38,1],smoke:[39,1],ring:[40,1],shard:[41,1],glint:[42,1],
  hex:[43,1],crack:[44,1],dust:[45,1],flare:[46,1],chevron:[47,1],crackle:[48,16]})});
/** Floats per instance in each pool, in vec4s of the layouts documented at the writers below. */
export const STRIDE=Object.freeze({sprite:28,mesh:20,beam:16,flat:24,distort:8});
export const RIBBON_POINTS=17;
export const SHAPE=Object.freeze({circle:0,lane:1,cone:2,ring:3,cell:4});

const TAU=Math.PI*2;
const K={sprite:0,flipbook:1,mesh:2,ribbon:3,beam:4,decal:5,shockwave:6,distortion:7,light:8,camera:9,screen:10,cue:11};
const DIRS={sphere:0,hemi:1,ring:2,cone:3,back:4,up:5};
const RANDOM_ROT=new Set(['smoke','dust','blast','crackle','shard']);

// ---------- generated sprite sheet ----------
function hash2(x,y,s){let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,974711)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;}
function vnoise(x,y,s){
 const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
 const a=hash2(xi,yi,s),b=hash2(xi+1,yi,s),c=hash2(xi,yi+1,s),d=hash2(xi+1,yi+1,s);
 return a+(b-a)*ux+(c-a)*uy+(a-b-c+d)*ux*uy;
}
function fbm(x,y,s){return vnoise(x,y,s)*.5+vnoise(x*2.03,y*2.03,s+7)*.3+vnoise(x*4.1,y*4.1,s+13)*.2;}
const sat=v=>v<0?0:v>1?1:v;
const smooth=(a,b,v)=>{const t=sat((v-a)/(b-a));return t*t*(3-2*t);};
function segment(px,py,ax,ay,bx,by){
 const vx=bx-ax,vy=by-ay,wx=px-ax,wy=py-ay,t=sat((wx*vx+wy*vy)/(vx*vx+vy*vy||1));
 return Math.hypot(wx-vx*t,wy-vy*t);
}
// Jagged lines for the crack cell and the sixteen crackle frames: [x0,y0,x1,y1,weight] in -1..1.
function bolts(seed,count,reach,forks){
 const lines=[];let s=seed;const r=()=>{s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0;return ((s^s>>>13)>>>0)/4294967296;};
 for(let i=0;i<count;i++){
  let a=(i+r()*.7)/count*TAU,x=0,y=0,len=reach*(.55+.45*r());const steps=5;
  for(let k=0;k<steps;k++){
   a+=(r()-.5)*1.1;const nx=x+Math.cos(a)*len/steps,ny=y+Math.sin(a)*len/steps;
   lines.push(x,y,nx,ny,1-k/steps*.6);
   if(forks&&r()<.4){const fa=a+(r()<.5?1:-1)*(.5+r()*.5),fl=len/steps*(.6+r()*.6);lines.push(nx,ny,nx+Math.cos(fa)*fl,ny+Math.sin(fa)*fl,.5-k/steps*.3);}
   x=nx;y=ny;
  }
 }
 return lines;
}
/** Paint the sheet as RGBA bytes, `cell` pixels a cell. No canvas, so Node can make it too.
 *  @param {number} [cell] @returns {Uint8Array} */
export function paintAtlas(cell=128){
 const cols=ATLAS.cols,size=cols*cell,out=new Uint8Array(size*size*4),half=cell/2;
 let heat=0,cover=0;
 const crack=bolts(77,7,.95,true),crackles=Array.from({length:16},(_,i)=>bolts(900+i*31,3+(i%3),.9,true));
 const lineField=(lines,u,v,width)=>{
  // A thin core and a glow three times as wide, in one pass over the segments.
  let best=0;
  for(let i=0;i<lines.length;i+=5){
   const d=segment(u,v,lines[i],lines[i+1],lines[i+2],lines[i+3]),w=width*lines[i+4];
   if(d>w*6)continue;
   const q=d*d/(w*w),c=(Math.exp(-q)*1.15+.3*Math.exp(-q/9))*lines[i+4];if(c>best)best=c;
  }
  return best;
 };
 const paint={
  blast(u,v,f){
   const t=f/35,d=Math.hypot(u,v),ang=Math.atan2(v,u);
   const grow=.42+.52*(1-(1-t)**2.6),n=fbm(u*2.6+11+t*.8,v*2.6-3-t*1.1,5),n2=fbm(Math.cos(ang)*1.7+t*2+4,Math.sin(ang)*1.7+9,23);
   const edge=grow*(.72+.36*n2),body=smooth(edge,edge*.5,d+(n-.5)*.34);
   // Holes eat the cloud from the middle of its life.
   const holes=smooth(t*1.5-.55,t*1.5-.2,n+.25*(1-d/grow));
   cover=body*holes*(1-smooth(.8,1,t));
   heat=sat((1-t)**1.7*(1.25-d/grow*.9)+(n-.5)*.5*(1-t))*body;
   heat=Math.max(heat,.12*cover);
  },
  dot(u,v){const d2=u*u+v*v;cover=heat=sat((Math.exp(-d2*4.2)-.015)/.985)*smooth(1,.8,Math.sqrt(d2));},
  spark(u,v){const d2=u*u+v*v;cover=heat=sat(Math.exp(-d2*22)+.5*Math.exp(-d2*5))*smooth(1,.7,Math.sqrt(d2));},
  streak(u,v){const a=sat(1-Math.abs(u));cover=heat=Math.exp(-v*v*70)*a**1.4+.35*Math.exp(-v*v*9)*a**3;},
  smoke(u,v){const d=Math.hypot(u,v),n=fbm(u*2.4+31,v*2.4+17,41);cover=smooth(.96,.25,d+(n-.5)*.75)*.92;heat=sat(.35+.9*n-.3*d);},
  ring(u,v){const d=Math.hypot(u,v);cover=heat=sat(Math.exp(-(((d-.82)/.05)**2))+.22*Math.exp(-(((d-.8)/.16)**2)));},
  shard(u,v){const e=Math.max(v*.9+Math.abs(u)*1.7-.75,-v-.7);cover=smooth(.02,-.03,e);heat=sat(.55+.5*v)*cover;},
  glint(u,v){
   const d=Math.hypot(u,v),a=Math.abs(u),b=Math.abs(v),fade=smooth(1,.2,d);
   cover=heat=sat(Math.exp(-d*d*30)+(.9*Math.exp(-b*34)*Math.exp(-a*2.6)+.9*Math.exp(-a*34)*Math.exp(-b*2.6))*fade);
  },
  hex(u,v){
   const a=Math.abs(u),b=Math.abs(v),h=Math.max(a*.866+b*.5,b);
   cover=heat=sat(Math.exp(-(((h-.78)/.05)**2))+.16*smooth(.8,.3,h));
  },
  crack(u,v){const d=Math.hypot(u,v);cover=heat=sat(lineField(crack,u,v,.03))*smooth(1,.75,d);},
  dust(u,v){const d=Math.hypot(u,v),n=fbm(u*1.8+5,v*1.8+71,59);cover=smooth(1,.1,d+(n-.5)*.5)*.7;heat=sat(.5+.6*n);},
  flare(u,v){const a=sat(1-Math.abs(u)),d2=u*u+v*v;cover=heat=sat(Math.exp(-v*v*260)*a*a+Math.exp(-d2*14)+.4*Math.exp(-u*u*260)*sat(1-Math.abs(v))**3*.6);},
  chevron(u,v){const e=Math.abs(v-.45+Math.abs(u)*.9);cover=heat=sat(Math.exp(-((e/.07)**2)))*smooth(.9,.7,Math.abs(u));},
  crackle(u,v,f){
   const d=Math.hypot(u,v),lines=crackles[f],life=1-f/15;
   cover=heat=sat(lineField(lines,u,v,.03)+.5*Math.exp(-d*d*26)*life)*smooth(1,.8,d)*(.45+.55*life);
  }
 };
 for(const [name,[first,count]] of Object.entries(ATLAS.frames)){
  const draw=paint[name];
  for(let f=0;f<count;f++){
   const index=first+f,cx=(index%cols)*cell,cy=Math.floor(index/cols)*cell;
   for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
    const u=(x+.5-half)/half,v=(y+.5-half)/half;
    // One texel of empty border keeps a neighbour's frame out of a bilinear tap.
    if(x<1||y<1||x>cell-2||y>cell-2){heat=cover=0;}else draw(u,v,f);
    const at=4*((cy+y)*size+cx+x),h=Math.round(sat(heat)*255);
    out[at]=h;out[at+1]=h;out[at+2]=h;out[at+3]=Math.round(sat(cover)*255);
   }
  }
 }
 return out;
}

// ---------- colour ----------
const toLinear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;

/** @typedef {{position?:{x:number,y:number,z:number},to?:{x:number,y:number,z:number},direction?:number,scale?:number,
 *   color?:number,color2?:number,radius?:number,length?:number,half?:number,flip?:boolean,tick?:number,ticks?:number,variant?:string}} SpawnParams */

/** @param {{tier?:string,cell?:number,reducedMotion?:boolean,plane?:'xz'|'xy',unit?:number,linear?:boolean,depth?:number,gravity?:number,lift?:number,effects?:Record<string,any>}} [options] */
export function createCore(options={}){
 const tierName=options.tier||'phone-high',tier=TIERS[tierName];
 if(!tier)throw Error('Unknown effect tier '+tierName);
 const plane=options.plane||'xz',unit=options.unit||1,linear=options.linear!==false;
 const cell=options.cell||(tier.device==='phone'?64:128),depth=options.depth??1,gravityScale=options.gravity??1,lift=(options.lift??.11)*unit;
 const table=options.effects||EFFECTS;
 // Ground basis: S is right, U is up (toward the camera in the flight), F is forward at yaw 0.
 const U=plane==='xz'?[0,1,0]:[0,0,1],F=plane==='xz'?[0,0,1]:[0,1,0];
 const cap={
  sprites:Math.max(64,Math.round(BASE_POOL.sprites*tier.pct)),meshes:tier.meshes*4,flats:BASE_POOL.flats,beams:BASE_POOL.beams,
  ribbons:BASE_POOL.ribbons,lights:tier.lights,distorts:tier.distortion?4:0,effects:BASE_POOL.effects,pulses:8,cues:32
 };
 const sprite=new Float32Array(cap.sprites*STRIDE.sprite),spriteEnd=new Float32Array(cap.sprites).fill(-1e9);
 const mesh=new Float32Array(Math.max(1,cap.meshes)*STRIDE.mesh),meshEnd=new Float32Array(Math.max(1,cap.meshes)).fill(-1e9);
 const beam=new Float32Array(cap.beams*STRIDE.beam),beamEnd=new Float32Array(cap.beams).fill(-1e9);
 const flat=new Float32Array(cap.flats*STRIDE.flat),flatEnd=new Float32Array(cap.flats).fill(-1e9);
 const distort=new Float32Array(Math.max(1,cap.distorts)*STRIDE.distort),distortEnd=new Float32Array(Math.max(1,cap.distorts)).fill(-1e9);
 // Nothing is alive: every instance's spawn tick (the fourth float) is far in the past.
 const kill=(data,stride)=>{for(let i=3;i<data.length;i+=stride)data[i]=-1e9;};
 kill(sprite,STRIDE.sprite);kill(mesh,STRIDE.mesh);kill(beam,STRIDE.beam);kill(flat,STRIDE.flat);kill(distort,STRIDE.distort);
 const ribbonVerts=cap.ribbons*RIBBON_POINTS*2;
 const ribbonPosition=new Float32Array(ribbonVerts*3),ribbonColor=new Float32Array(ribbonVerts*4),ribbonUv=new Float32Array(ribbonVerts*2);
 const ribbonIndex=new Uint16Array(cap.ribbons*(RIBBON_POINTS-1)*6);
 for(let r=0,w=0;r<cap.ribbons;r++)for(let i=0;i<RIBBON_POINTS;i++){
  const v=(r*RIBBON_POINTS+i)*2;
  ribbonUv[v*2]=ribbonUv[v*2+2]=i/(RIBBON_POINTS-1);ribbonUv[v*2+1]=0;ribbonUv[v*2+3]=1;
  if(i<RIBBON_POINTS-1){ribbonIndex[w++]=v;ribbonIndex[w++]=v+1;ribbonIndex[w++]=v+2;ribbonIndex[w++]=v+1;ribbonIndex[w++]=v+3;ribbonIndex[w++]=v+2;}
 }
 // Dirty instance ranges, read and cleared by the back end after it uploads.
 const dirty={sprite:[1e9,-1],mesh:[1e9,-1],beam:[1e9,-1],flat:[1e9,-1],distort:[1e9,-1],ribbon:false};
 const touch=(range,i)=>{if(i<range[0])range[0]=i;if(i>range[1])range[1]=i;};
 // The tick after which each pool is known to be empty: a back end hides an empty batch.
 const until={sprite:-1e9,mesh:-1e9,beam:-1e9,flat:-1e9,distort:-1e9};
 const lights=Array.from({length:cap.lights},()=>({x:0,y:0,z:0,r:0,g:0,b:0,intensity:0,distance:1}));
 const camera={trauma:0,x:0,y:0,roll:0,zoom:0,hitStop:0};
 const screen={flash:0,flashR:1,flashG:1,flashB:1,vignette:0,fringe:0,speedLines:0};
 const cues=Array.from({length:cap.cues},()=>({sound:'',haptic:/** @type {number[]|null} */(null),effect:'',variant:'',x:0,y:0,z:0,tick:0}));
 let cueCount=0;

 // ---------- compile the definitions for every tier, plain and reduced ----------
 let maxLayers=1;
 const rgb=(hex,out,at)=>{
  const r=(hex>>16&255)/255,g=(hex>>8&255)/255,b=(hex&255)/255;
  out[at]=linear?toLinear(r):r;out[at+1]=linear?toLinear(g):g;out[at+2]=linear?toLinear(b):b;
 };
 function compileLayer(l,index,def){
  const c=new Float32Array(6),source=v=>v==='param'||v===undefined?1:v==='param2'?2:0;
  const end=l.colorEnd??l.colorHot??l.color;
  if(typeof l.color==='number')rgb(l.color,c,0);
  if(typeof end==='number')rgb(end,c,3);
  const frames=ATLAS.frames[l.kind==='flipbook'?l.sheet:l.kind==='decal'?(l.shape==='crack'?'crack':'smoke'):l.tex||'dot']||ATLAS.frames.dot;
  const pair=(v,d0,d1)=>Array.isArray(v)?v:[v??d0,v??d1];
  const size=pair(l.size,1,1),speed=pair(l.speed,0,0),age=pair(l.age,1,1),width=pair(l.width,.3,.3),radius=pair(l.radius,1,1),blend=pair(l.blend,l.kind==='decal'?1:0,l.kind==='decal'?1:0),ann=pair(l.annulus,0,0);
  return {
   id:l.id,index,kind:K[l.kind],part:l.part?def.parts.indexOf(l.part)+1:0,at:l.at||0,fromSpan:l.from==='span',fillSpan:l.fill==='span',life:l.life||0,
   repeat:l.repeat?l.repeat.count:1,every:l.repeat?l.repeat.every:0,chain:l.repeat?l.repeat.scatter||0:0,
   anchor:l.anchor==='follow'?2:l.anchor==='end'||(l.anchor===undefined&&l.from==='span')?1:0,byRadius:!!l.byRadius,
   burst:l.burst||0,rate:l.rate||0,frame0:frames[0],frames:frames[1],age0:age[0],age1:age[1],speed0:speed[0],speed1:speed[1],
   dir:DIRS[l.dir]??0,spread:l.spread??Math.PI,lift:l.lift||0,scatter:l.scatter||0,ringR:l.ringR||0,ann0:ann[0],ann1:ann[1],ahead:l.ahead||0,
   height:l.height||0,drag:l.drag||0,gravity:(l.gravity||0)*gravityScale,size0:size[0],size1:size[1],stretch:l.stretch||0,spin:l.spin||0,
   rot:l.rot??(RANDOM_ROT.has(l.tex||l.sheet||'')||l.spin?NaN:0),fadeIn:l.fadeIn||0,alpha:l.alpha??1,hot:l.white??.5,blend0:blend[0],blend1:blend[1],glow:l.glow===true?1:l.glow||0,
   c0:source(l.color),c1:source(end),r0:c[0],g0:c[1],b0:c[2],r1:c[3],g1:c[4],b1:c[5],
   mode:l.mode==='arc'?0:l.mode==='socket'?2:1,sweep:l.sweep||1,trail:l.trail||6,w0:width[0],w1:width[1],flat:l.flat?1:0,gain:l.gain??1,
   width:width[0],jitter:l.jitter||0,scroll:l.scroll||0,count:l.count||1,target:l.target==='ring'?1:0,reach:l.reach||1,
   shape:l.kind==='shockwave'?SHAPE.ring:l.shape==='lane'?SHAPE.lane:l.shape==='cone'?SHAPE.cone:l.shape==='circle'?SHAPE.circle:SHAPE.cell,
   telegraph:!!l.telegraph,grow:l.grow??1,fillMode:l.mode==='drain'?2:l.mode==='fill'?1:0,hotTicks:l.hot||0,linger:l.linger||0,edge:l.edge||.085,
   rad0:radius[0],rad1:radius[1],thickness:l.thickness||.06,strength:l.strength||0,intensity:l.intensity||0,distance:l.distance||1,
   trauma:l.trauma||0,zoom:l.zoom||0,hitStop:l.hitStop||0,flash:l.flash||0,vignette:l.vignette||0,fringe:l.fringe||0,speedLines:l.speedLines||0,
   sound:l.sound||'',haptic:l.haptic||null
  };
 }
 function compile(name,source,tierKey,reduced){
  const parts=[];for(const l of source.layers)if(l.part&&!parts.includes(l.part))parts.push(l.part);
  let def=fit(source,tierKey);if(reduced)def=reduce(def);
  const d=source.defaults||{},colors=new Float32Array(6);
  rgb(d.color??0xffffff,colors,0);rgb(d.color2??d.color??0xffffff,colors,3);
  const variants=new Map();
  for(const [key,v] of Object.entries(source.variants||{})){
   const vc=new Float32Array(6);rgb(v.color??d.color??0xffffff,vc,0);rgb(v.color2??v.color??d.color2??0xffffff,vc,3);variants.set(key,vc);
  }
  const out={name,parts,colors,variants,radius:d.radius??1,length:d.length??0,half:d.half??1,ticks:d.ticks??0,
   motion:source.motion?(source.motion.type==='arc'?2:1):0,arc:source.motion?.height||0,dropped:def.dropped.length,layers:/** @type {ReturnType<typeof compileLayer>[]} */([])};
  out.layers=def.layers.map((/** @type {any} */l,/** @type {number} */i)=>compileLayer(l,i,out));
  maxLayers=Math.max(maxLayers,out.layers.length);
  return out;
 }
 /** @type {Map<string,{def:ReturnType<typeof compile>,part:number}>[]} */
 const compiled=[];
 for(const key of TIER_NAMES)for(const reduced of [false,true]){
  const map=new Map();
  for(const [name,source] of Object.entries(table)){
   const def=compile(name,source,key,reduced);
   map.set(name,{def,part:0});
   def.parts.forEach((part,i)=>map.set(name+'#'+part,{def,part:i+1}));
  }
  compiled.push(map);
 }
 let active=compiled[TIER_NAMES.indexOf(tierName)*2+(options.reducedMotion?1:0)],reduced=!!options.reducedMotion,activeTier=tierName;

 // ---------- live effects ----------
 const E=cap.effects,L=maxLayers;
 const iDef=/** @type {(ReturnType<typeof compile>|null)[]} */(new Array(E).fill(null)),iVariant=new Array(E).fill('');
 const iGen=new Uint16Array(E),iAlive=new Uint8Array(E),iPart=new Uint8Array(E),iSeed=new Uint32Array(E);
 const iStart=new Float64Array(E),iCursor=new Float64Array(E),iSpan=new Float64Array(E),iEnd=new Float64Array(E);
 const iPos=new Float32Array(E*3),iTo=new Float32Array(E*3),iYaw=new Float32Array(E),iScale=new Float32Array(E),iRadius=new Float32Array(E);
 const iHalf=new Float32Array(E),iColor=new Float32Array(E*6),iAcc=new Float32Array(E*L),iSlot=new Int16Array(E*L);
 // ---------- ribbons ----------
 const R=cap.ribbons,N=RIBBON_POINTS;
 const rAlive=new Uint8Array(R),rMode=new Uint8Array(R),rFlat=new Uint8Array(R),rOwner=new Int32Array(R).fill(-1);
 const rStart=new Float64Array(R),rSpan=new Float32Array(R),rEnd=new Float64Array(R),rTrail=new Float32Array(R),rSweep=new Float32Array(R);
 const rFrom=new Float32Array(R*3),rTo=new Float32Array(R*3),rArc=new Float32Array(R),rYaw=new Float32Array(R),rRadius=new Float32Array(R);
 const rA0=new Float32Array(R),rA1=new Float32Array(R),rW0=new Float32Array(R),rW1=new Float32Array(R),rColor=new Float32Array(R*6),rHot=new Float32Array(R);
 const rHistory=new Float32Array(R*N*3),rFilled=new Uint8Array(R);
 // ---------- lights and screen pulses ----------
 const lOn=new Uint8Array(cap.lights),lStart=new Float64Array(cap.lights),lLife=new Float32Array(cap.lights),lBase=new Float32Array(cap.lights),lOwner=new Int32Array(cap.lights).fill(-1),lHeld=new Uint8Array(cap.lights);
 const pOn=new Uint8Array(cap.pulses),pStart=new Float64Array(cap.pulses),pLife=new Float32Array(cap.pulses),pValue=new Float32Array(cap.pulses*4),pOwner=new Int32Array(cap.pulses).fill(-1);
 const flashTicks=new Float64Array(FLASH.perSecond).fill(-1e9);
 let flashAt=0,traumaValue=0,traumaTick=0,zoomValue=0,zoomTick=0,hitUntil=-1e9;
 const stat={particles:0,meshes:0,ribbons:0,beams:0,flats:0,distortions:0,lights:0,effects:0,spawned:0,refused:0,droppedLayers:0,poolOverwrites:0,
  flashesSuppressed:0,flashPeak:0,tier:tierName,reducedMotion:reduced,capacity:cap};
 let cursor={sprite:0,mesh:0,beam:0,flat:0,distort:0,ribbon:0,light:0,effect:0,pulse:0};
 let lastTick=-1,started=false,serial=0,now=0;

 // xorshift32; reseeded per layer and tick so one effect never disturbs another's pattern.
 let rs=1;
 const seed=(a,b,c)=>{let h=Math.imul(a|0,2654435761)^Math.imul(b+1|0,2246822519)^Math.imul(c+7|0,3266489917);h^=h>>>15;h=Math.imul(h,2246822519);h^=h>>>13;rs=h|0||1;};
 const rnd=()=>{rs^=rs<<13;rs^=rs>>>17;rs^=rs<<5;return (rs>>>0)/4294967296;};

 // Scratch for the frame of the effect being stepped: side S, forward D, the two colours, the anchors.
 let sx=1,sy=0,sz=0,dx=0,dy=0,dz=1,ax=0,ay=0,az=0,bx=0,by=0,bz=0,fx_=0,fy=0,fz=0,kUnit=1,kRad=1;
 let c0r=1,c0g=1,c0b=1,c1r=1,c1g=1,c1b=1;
 function frame(e,tick){
  const yaw=iYaw[e],sn=Math.sin(yaw),cs=Math.cos(yaw);
  // D = right*sin + F*cos, S = right*cos - F*sin. Right is +x in both planes.
  dx=sn+F[0]*cs;dy=F[1]*cs;dz=F[2]*cs;sx=cs-F[0]*sn;sy=-F[1]*sn;sz=-F[2]*sn;
  ax=iPos[e*3];ay=iPos[e*3+1];az=iPos[e*3+2];bx=iTo[e*3];by=iTo[e*3+1];bz=iTo[e*3+2];
  kUnit=unit*iScale[e];kRad=iRadius[e]*iScale[e];
  const def=iDef[e],span=iSpan[e];
  if(def&&def.motion&&span>0){
   const t=Math.min(1,Math.max(0,(tick-iStart[e])/span)),h=def.motion===2?def.arc*kUnit*4*t*(1-t):0;
   fx_=ax+(bx-ax)*t+U[0]*h;fy=ay+(by-ay)*t+U[1]*h;fz=az+(bz-az)*t+U[2]*h;
  }else{fx_=ax;fy=ay;fz=az;}
 }
 function colours(e,l){
  const at=e*6;
  if(l.c0===1){c0r=iColor[at];c0g=iColor[at+1];c0b=iColor[at+2];}else if(l.c0===2){c0r=iColor[at+3];c0g=iColor[at+4];c0b=iColor[at+5];}else{c0r=l.r0;c0g=l.g0;c0b=l.b0;}
  if(l.c1===1){c1r=iColor[at];c1g=iColor[at+1];c1b=iColor[at+2];}else if(l.c1===2){c1r=iColor[at+3];c1g=iColor[at+4];c1b=iColor[at+5];}else{c1r=l.r1;c1g=l.g1;c1b=l.b1;}
 }
 // Anchor of a layer (px,py,pz), with the centre of a repeat in a chain.
 let px=0,py=0,pz=0;
 function anchor(e,l,repeatIndex){
  if(l.anchor===2){px=fx_;py=fy;pz=fz;}else if(l.anchor===1&&iDef[e].motion){px=bx;py=by;pz=bz;}
  else if(l.anchor===1&&!l.fromSpan){px=bx;py=by;pz=bz;}else{px=ax;py=ay;pz=az;}
  if(l.chain>0){
   seed(iSeed[e],9973,repeatIndex);
   const a=rnd()*TAU,r=Math.sqrt(rnd())*l.chain*(l.byRadius?kRad:kUnit);
   px+=(sx*Math.cos(a)+dx*Math.sin(a))*r;py+=(sy*Math.cos(a)+dy*Math.sin(a))*r;pz+=(sz*Math.cos(a)+dz*Math.sin(a))*r;
  }
 }
 const take=(name,ends,size)=>{
  // The next slot that has expired, else the oldest by rotation.
  let at=cursor[name];
  for(let n=0;n<size;n++){const i=(at+n)%size;if(ends[i]<=now){cursor[name]=(i+1)%size;return i;}}
  stat.poolOverwrites++;cursor[name]=(at+1)%size;return at;
 };

 // sprite: [origin.xyz, spawn] [velocity.xyz, life] [rgb0, hot] [rgb1, alpha] [size0, size1, spin, drag]
 //         [frame0, frames, gravity, rotation] [stretch, blend0, blend1, fadeIn]
 // mesh:   [origin.xyz, spawn] [velocity.xyz, life] [rgb, size] [axis.xyz, spin] [drag, gravity, floor, glow]
 function emit(e,l,tick,count,repeatIndex){
  const isMesh=l.kind===K.mesh;
  if(isMesh&&!cap.meshes)return;
  const k=l.byRadius?kRad:kUnit;
  anchor(e,l,repeatIndex);colours(e,l);
  seed(iSeed[e],l.index*131+repeatIndex,tick);
  const floor=px*U[0]+py*U[1]+pz*U[2];
  for(let n=0;n<count;n++){
   const a=rnd()*TAU;let os=0,ou=l.height*k,od=0;
   if(l.scatter>0){const b=rnd()*TAU,r=Math.sqrt(rnd())*l.scatter*k;os+=Math.cos(b)*r;od+=Math.sin(b)*r;}
   if(l.ringR>0){os+=Math.cos(a)*l.ringR*k;od+=Math.sin(a)*l.ringR*k;}
   if(l.ann1>0){const r=(l.ann0+(l.ann1-l.ann0)*Math.sqrt(rnd()))*k;os+=Math.cos(a)*r;ou+=Math.sin(a)*r*depth;od+=l.ahead*k;}
   let vs=0,vu=0,vd=0;const b=rnd()*TAU;
   if(l.dir===0||l.dir===1){const z=2*rnd()-1,rr=Math.sqrt(1-z*z);vs=rr*Math.cos(b);vd=rr*Math.sin(b);vu=l.dir===1?Math.abs(z):z;}
   else if(l.dir===2){vs=Math.cos(a);vd=Math.sin(a);vu=l.lift;}
   else if(l.dir===5){const sp=rnd()*l.spread,sn=Math.sin(sp);vs=sn*Math.cos(b);vd=sn*Math.sin(b);vu=Math.cos(sp);}
   else{const sp=rnd()*l.spread,sn=Math.sin(sp);vs=sn*Math.cos(b);vu=sn*Math.sin(b)+l.lift;vd=l.dir===4?-Math.cos(sp):Math.cos(sp);}
   const speed=(l.speed0+(l.speed1-l.speed0)*rnd())*k;vu*=depth;
   const vx=(sx*vs+U[0]*vu+dx*vd)*speed,vy=(sy*vs+U[1]*vu+dy*vd)*speed,vz=(sz*vs+U[2]*vu+dz*vd)*speed;
   const ox=px+sx*os+U[0]*ou+dx*od,oy=py+sy*os+U[1]*ou+dy*od,oz=pz+sz*os+U[2]*ou+dz*od;
   const life=l.age0+(l.age1-l.age0)*rnd(),vary=.8+.4*rnd();
   if(isMesh){
    const i=take('mesh',meshEnd,cap.meshes),at=i*STRIDE.mesh;
    let qx=rnd()-.5,qy=rnd()-.5,qz=rnd()-.5;const ql=Math.hypot(qx,qy,qz)||1;
    mesh[at]=ox;mesh[at+1]=oy;mesh[at+2]=oz;mesh[at+3]=tick;mesh[at+4]=vx;mesh[at+5]=vy;mesh[at+6]=vz;mesh[at+7]=life;
    mesh[at+8]=c0r;mesh[at+9]=c0g;mesh[at+10]=c0b;mesh[at+11]=(l.size0+(l.size1-l.size0)*rnd())*k;
    mesh[at+12]=qx/ql;mesh[at+13]=qy/ql;mesh[at+14]=qz/ql;mesh[at+15]=(.12+.3*rnd())*(rnd()<.5?-1:1);
    mesh[at+16]=l.drag;mesh[at+17]=l.gravity*kUnit;mesh[at+18]=floor+.04*kUnit;mesh[at+19]=l.glow;
    meshEnd[i]=tick+life;touch(dirty.mesh,i);if(tick+life>until.mesh)until.mesh=tick+life;
   }else{
    const i=take('sprite',spriteEnd,cap.sprites),at=i*STRIDE.sprite;
    sprite[at]=ox;sprite[at+1]=oy;sprite[at+2]=oz;sprite[at+3]=tick;sprite[at+4]=vx;sprite[at+5]=vy;sprite[at+6]=vz;sprite[at+7]=life;
    sprite[at+8]=c0r;sprite[at+9]=c0g;sprite[at+10]=c0b;sprite[at+11]=l.hot;sprite[at+12]=c1r;sprite[at+13]=c1g;sprite[at+14]=c1b;sprite[at+15]=l.alpha;
    sprite[at+16]=l.size0*k*vary;sprite[at+17]=l.size1*k*vary;sprite[at+18]=l.spin*(rnd()<.5?-1:1);sprite[at+19]=l.drag;
    sprite[at+20]=l.frame0;sprite[at+21]=l.frames;sprite[at+22]=l.gravity*kUnit;sprite[at+23]=l.rot===l.rot?l.rot:rnd()*TAU;
    sprite[at+24]=l.stretch;sprite[at+25]=l.blend0;sprite[at+26]=l.blend1;sprite[at+27]=l.fadeIn;
    spriteEnd[i]=tick+life;touch(dirty.sprite,i);if(tick+life>until.sprite)until.sprite=tick+life;
   }
  }
 }
 // flat:   [position.xyz, spawn] [halfX, halfZ, yaw, life] [rgb, shape] [rgb2, alpha] [p0, p1, p2, p3] [lift, edge, seed, linger]
 //   telegraph p: half angle, fill mode, hot ticks, 1      ring p: r0, r1, thickness (all as fractions of the half size), 0
 //   cell p: first cell, blend at start, blend at end, growth start
 function writeFlat(i,e,l,tick,life){
  const at=i*STRIDE.flat,k=l.byRadius?kRad:kUnit;
  let hx=l.rad1*k,hz=hx,cx=px,cy=py,cz=pz,p0=0,p1=0,p2=0,p3=0;
  if(l.kind===K.shockwave){hx=hz=Math.max(l.rad0,l.rad1)*k*1.06;p0=l.rad0*k/hx;p1=l.rad1*k/hx;p2=l.thickness*k/hx;}
  else if(l.telegraph){
   p0=iHalf[e];p1=l.fillMode;p2=l.hotTicks;p3=1;
   if(l.shape===SHAPE.lane){hz=(Math.hypot(bx-ax,by-ay,bz-az)||iDef[e].length*kUnit)/2;cx+=dx*hz;cy+=dy*hz;cz+=dz*hz;}
  }else{p0=l.frame0;p1=l.blend0;p2=l.blend1;p3=l.grow;}
  flat[at]=cx;flat[at+1]=cy;flat[at+2]=cz;flat[at+3]=tick;flat[at+4]=hx;flat[at+5]=hz;flat[at+6]=iYaw[e];flat[at+7]=life;
  flat[at+8]=c0r;flat[at+9]=c0g;flat[at+10]=c0b;flat[at+11]=l.shape;flat[at+12]=c1r;flat[at+13]=c1g;flat[at+14]=c1b;flat[at+15]=l.alpha;
  flat[at+16]=p0;flat[at+17]=p1;flat[at+18]=p2;flat[at+19]=p3;flat[at+20]=lift*(l.kind===K.shockwave?1.4:l.telegraph?1.2:1);flat[at+21]=l.edge*unit;flat[at+22]=(iSeed[e]%628)/100;flat[at+23]=l.linger;
  flatEnd[i]=tick+life+l.linger;touch(dirty.flat,i);if(flatEnd[i]>until.flat)until.flat=flatEnd[i];
 }
 // beam:   [from.xyz, spawn] [to.xyz, life] [rgb, width] [jitter, scroll, seed, hot]
 function writeBeam(i,l,tick,life,x0,y0,z0,x1,y1,z1,k,seedValue){
  const at=i*STRIDE.beam;
  beam[at]=x0;beam[at+1]=y0;beam[at+2]=z0;beam[at+3]=tick;beam[at+4]=x1;beam[at+5]=y1;beam[at+6]=z1;beam[at+7]=life;
  beam[at+8]=c0r;beam[at+9]=c0g;beam[at+10]=c0b;beam[at+11]=l.width*k;beam[at+12]=l.jitter;beam[at+13]=l.scroll;beam[at+14]=seedValue;beam[at+15]=l.hot;
  beamEnd[i]=tick+life;touch(dirty.beam,i);if(tick+life>until.beam)until.beam=tick+life;
 }
 function fire(e,l,tick,repeatIndex,life){
  const k=l.byRadius?kRad:kUnit,handle=e+1|iGen[e]<<8,slotAt=e*L+l.index;
  switch(l.kind){
   case K.sprite:case K.flipbook:case K.mesh:if(l.burst)emit(e,l,tick,l.burst,repeatIndex);break;
   case K.ribbon:{
    const r=take('ribbon',rEnd,R),at=r*3;
    rAlive[r]=1;rMode[r]=l.mode;rFlat[r]=l.flat;rOwner[r]=handle;rStart[r]=tick;rTrail[r]=l.trail;rSweep[r]=l.sweep;rHot[r]=l.hot;
    colours(e,l);rColor[r*6]=c0r*l.gain;rColor[r*6+1]=c0g*l.gain;rColor[r*6+2]=c0b*l.gain;rColor[r*6+3]=c1r*l.gain;rColor[r*6+4]=c1g*l.gain;rColor[r*6+5]=c1b*l.gain;
    rYaw[r]=iYaw[e];rArc[r]=iDef[e].motion===2?iDef[e].arc*kUnit:0;rW0[r]=l.w0*k;rW1[r]=l.w1*k;
    const h=l.height*k;
    rFrom[at]=ax+U[0]*h;rFrom[at+1]=ay+U[1]*h;rFrom[at+2]=az+U[2]*h;rTo[at]=bx+U[0]*h;rTo[at+1]=by+U[1]*h;rTo[at+2]=bz+U[2]*h;
    if(l.mode===0){rSpan[r]=life;rEnd[r]=tick+life;rRadius[r]=l.rad0*k;rA0[r]=-iHalf[e];rA1[r]=iHalf[e];}
    else if(l.mode===1){rSpan[r]=Math.max(1,life);rEnd[r]=tick+life+l.trail;}
    else{rSpan[r]=life;rEnd[r]=tick+life+N;rFilled[r]=0;for(let i=0;i<N;i++){rHistory[(r*N+i)*3]=fx_+U[0]*h;rHistory[(r*N+i)*3+1]=fy+U[1]*h;rHistory[(r*N+i)*3+2]=fz+U[2]*h;}
     rFrom[at]=U[0]*h;rFrom[at+1]=U[1]*h;rFrom[at+2]=U[2]*h;}
    iSlot[slotAt]=r+1;break;
   }
   case K.beam:{
    colours(e,l);anchor(e,l,repeatIndex);seed(iSeed[e],l.index*131+repeatIndex,tick);
    for(let n=0;n<l.count;n++){
     const i=take('beam',beamEnd,cap.beams);
     if(l.target===1){const a=rnd()*TAU,r=l.reach*k*(.7+.3*rnd());
      writeBeam(i,l,tick,life,px+U[0]*kUnit*.3,py+U[1]*kUnit*.3,pz+U[2]*kUnit*.3,px+(sx*Math.cos(a)+dx*Math.sin(a))*r+U[0]*kUnit*.3,py+(sy*Math.cos(a)+dy*Math.sin(a))*r+U[1]*kUnit*.3,pz+(sz*Math.cos(a)+dz*Math.sin(a))*r+U[2]*kUnit*.3,k,rnd()*100);}
     else{writeBeam(i,l,tick,life,ax,ay,az,bx,by,bz,kUnit,rnd()*100);iSlot[slotAt]=i+1;}
    }
    break;
   }
   case K.decal:case K.shockwave:{
    colours(e,l);anchor(e,l,repeatIndex);
    const i=take('flat',flatEnd,cap.flats);writeFlat(i,e,l,tick,life);iSlot[slotAt]=i+1;break;
   }
   case K.distortion:{
    if(!cap.distorts)break;
    anchor(e,l,repeatIndex);
    const i=take('distort',distortEnd,cap.distorts),at=i*STRIDE.distort;
    distort[at]=px;distort[at+1]=py;distort[at+2]=pz;distort[at+3]=tick;distort[at+4]=l.rad0*k;distort[at+5]=l.rad1*k;distort[at+6]=l.strength;distort[at+7]=life;
    distortEnd[i]=tick+life;touch(dirty.distort,i);if(tick+life>until.distort)until.distort=tick+life;iSlot[slotAt]=i+1;break;
   }
   case K.light:{
    if(!cap.lights)break;
    colours(e,l);anchor(e,l,repeatIndex);
    let i=cursor.light;for(let n=0;n<cap.lights;n++){const j=(cursor.light+n)%cap.lights;if(!lOn[j]){i=j;break;}}
    cursor.light=(i+1)%cap.lights;
    const light=lights[i],h=l.height*kUnit;
    lOn[i]=1;lStart[i]=tick;lLife[i]=life;lBase[i]=l.intensity;lOwner[i]=l.anchor===2?handle:-1;lHeld[i]=l.fillSpan?1:0;
    light.x=px+U[0]*h;light.y=py+U[1]*h;light.z=pz+U[2]*h;light.r=c0r;light.g=c0g;light.b=c0b;light.distance=l.distance*kUnit;light.intensity=0;
    iSlot[slotAt]=i+1;break;
   }
   case K.camera:{
    if(l.trauma>0){traumaValue=Math.min(1,Math.max(0,traumaValue-.03*Math.max(0,tick-traumaTick))+l.trauma);traumaTick=tick;}
    if(l.zoom!==0){zoomValue=zoomValue*Math.exp(-.12*Math.max(0,tick-zoomTick))+l.zoom;zoomTick=tick;}
    if(l.hitStop>0)hitUntil=Math.max(hitUntil,tick+l.hitStop);
    break;
   }
   case K.screen:{
    let value=Math.min(l.flash,reduced?FLASH.reducedCap:FLASH.luminanceCap);
    if(value>=FLASH.largeFrom){
     // A fourth large flash inside the window is not shown at all.
     if(tick-flashTicks[flashAt]<FLASH.windowTicks){value=0;stat.flashesSuppressed++;}
     else{flashTicks[flashAt]=tick;flashAt=(flashAt+1)%FLASH.perSecond;}
    }
    if(!(value>0||l.vignette>0||l.fringe>0||l.speedLines>0))break;
    let i=cursor.pulse;for(let n=0;n<cap.pulses;n++){const j=(cursor.pulse+n)%cap.pulses;if(!pOn[j]){i=j;break;}}
    cursor.pulse=(i+1)%cap.pulses;
    pOn[i]=1;pStart[i]=tick;pLife[i]=Math.max(1,life);pOwner[i]=l.fillSpan?handle:-1;
    pValue[i*4]=value;pValue[i*4+1]=l.vignette;pValue[i*4+2]=l.fringe;pValue[i*4+3]=l.speedLines;
    iSlot[slotAt]=i+1;break;
   }
   case K.cue:{
    if(cueCount>=cap.cues)break;
    const cue=cues[cueCount++];
    anchor(e,l,repeatIndex);
    cue.sound=l.sound;cue.haptic=l.haptic;cue.effect=iDef[e].name;cue.variant=iVariant[e];cue.x=px;cue.y=py;cue.z=pz;cue.tick=tick;
    break;
   }
  }
 }
 function step(e,tick){
  const def=iDef[e],span=iSpan[e],part=iPart[e],local=tick-iStart[e];
  frame(e,tick);
  for(let li=0;li<def.layers.length;li++){
   const l=def.layers[li];
   if(part&&l.part!==part)continue;
   // A part fired on its own starts now: there is no flight to wait for.
   const start=Math.max(0,(l.fromSpan&&!part?span:0)+(l.fromSpan&&part?0:l.at));
   const life=l.fillSpan?Math.max(1,span-l.at):l.life,t=local-start;
   if(t<0)continue;
   if(l.every>0?t%l.every===0&&t/l.every<l.repeat:t===0)fire(e,l,tick,l.every>0?t/l.every:0,life);
   if(l.rate>0&&t<life&&l.kind<=K.mesh){
    const at=e*L+li;iAcc[at]+=l.rate;
    const n=Math.floor(iAcc[at]);
    if(n>0){iAcc[at]-=n;emit(e,l,tick,n,0);}
   }
  }
 }
 function release(e){
  const handle=e+1|iGen[e]<<8;
  iAlive[e]=0;iGen[e]=iGen[e]+1&0x7fff;
  for(let i=0;i<cap.pulses;i++)if(pOn[i]&&pOwner[i]===handle){pLife[i]=Math.min(pLife[i],Math.max(1,now-pStart[i]+6));pOwner[i]=-1;}
 }
 /** @param {number} handle */
 const resolve=handle=>{const e=(handle&255)-1;return handle>0&&e>=0&&e<E&&iAlive[e]&&iGen[e]===handle>>8?e:-1;};

 /** Start an effect. Returns a handle for move() and stop(), or 0 when the name is unknown.
  *  @param {string} name @param {SpawnParams} [params] */
 function spawn(name,params){
  const entry=active.get(name);
  if(!entry){stat.refused++;return 0;}
  const def=entry.def,p=params||EMPTY;
  let e=-1;
  for(let n=0;n<E;n++){const i=(cursor.effect+n)%E;if(!iAlive[i]){e=i;break;}}
  if(e<0){
   // Full: the effect nearest its end gives way.
   let best=Infinity;for(let i=0;i<E;i++)if(iEnd[i]<best){best=iEnd[i];e=i;}
   release(e);stat.poolOverwrites++;
  }
  cursor.effect=(e+1)%E;
  const tick=p.tick??lastTick+1,scale=p.scale??1;
  iAlive[e]=1;iDef[e]=def;iPart[e]=entry.part;iVariant[e]=p.variant||'';iSeed[e]=Math.imul(++serial,2654435761)^Math.imul(tick|0,40503);
  iStart[e]=tick;iCursor[e]=tick-1;iScale[e]=scale;
  const span=entry.part?0:spanOf(def,p.ticks);
  iSpan[e]=entry.part&&p.ticks?Math.round(p.ticks):span;
  iRadius[e]=p.radius??def.radius*unit;iHalf[e]=(p.half??def.half)*(p.flip?-1:1);
  const at=e*3,pos=p.position;
  iPos[at]=pos?pos.x:0;iPos[at+1]=pos?pos.y:0;iPos[at+2]=pos?pos.z:0;
  let yaw=p.direction??0;
  if(p.to){
   iTo[at]=p.to.x;iTo[at+1]=p.to.y;iTo[at+2]=p.to.z;
   if(p.direction===undefined){const vx=iTo[at]-iPos[at],vf=(iTo[at]-iPos[at])*F[0]+(iTo[at+1]-iPos[at+1])*F[1]+(iTo[at+2]-iPos[at+2])*F[2];yaw=Math.atan2(vx,vf);}
  }else{
   // A part fired on its own happens where it is told: an impact has no flight left.
   const len=entry.part&&!p.ticks?0:p.length??def.length*unit,sn=Math.sin(yaw),cs=Math.cos(yaw);
   iTo[at]=iPos[at]+(sn+F[0]*cs)*len;iTo[at+1]=iPos[at+1]+F[1]*cs*len;iTo[at+2]=iPos[at+2]+F[2]*cs*len;
  }
  iYaw[e]=yaw;
  const colour=(p.variant&&def.variants.get(p.variant))||def.colors,c=e*6;
  for(let i=0;i<6;i++)iColor[c+i]=colour[i];
  if(p.color!==undefined)rgb(p.color,iColor,c);
  if(p.color2!==undefined)rgb(p.color2,iColor,c+3);
  let end=1;
  for(let li=0;li<def.layers.length;li++){
   const l=def.layers[li];iAcc[e*L+li]=0;iSlot[e*L+li]=0;
   if(entry.part&&l.part!==entry.part)continue;
   const s=Math.max(0,(l.fromSpan&&!entry.part?iSpan[e]:0)+(l.fromSpan&&entry.part?0:l.at));
   end=Math.max(end,s+(l.fillSpan?Math.max(1,iSpan[e]-l.at):l.life)+(l.repeat-1)*l.every+1);
  }
  iEnd[e]=tick+end;
  stat.spawned++;stat.droppedLayers+=def.dropped;
  return e+1|iGen[e]<<8;
 }
 const EMPTY=Object.freeze({});
 /** Move a live effect: its followers, held beam and telegraph go with it.
  *  @param {number} handle @param {{x:number,y:number,z:number}} position @param {{x:number,y:number,z:number}} [to] */
 function move(handle,position,to){
  const e=resolve(handle);if(e<0)return false;
  const at=e*3,mx=position.x-iPos[at],my=position.y-iPos[at+1],mz=position.z-iPos[at+2];
  iPos[at]=position.x;iPos[at+1]=position.y;iPos[at+2]=position.z;
  if(to){iTo[at]=to.x;iTo[at+1]=to.y;iTo[at+2]=to.z;}else{iTo[at]+=mx;iTo[at+1]+=my;iTo[at+2]+=mz;}
  const def=iDef[e];
  for(let li=0;li<def.layers.length;li++){
   const slot=iSlot[e*L+li]-1,l=def.layers[li];
   if(slot<0)continue;
   if(l.kind===K.beam&&beamEnd[slot]>now){const b=slot*STRIDE.beam;beam[b]=iPos[at];beam[b+1]=iPos[at+1];beam[b+2]=iPos[at+2];beam[b+4]=iTo[at];beam[b+5]=iTo[at+1];beam[b+6]=iTo[at+2];touch(dirty.beam,slot);}
   else if((l.kind===K.decal||l.kind===K.shockwave)&&flatEnd[slot]>now){const f=slot*STRIDE.flat;flat[f]+=mx;flat[f+1]+=my;flat[f+2]+=mz;touch(dirty.flat,slot);}
  }
  return true;
 }
 /** End a live effect now: held layers fade, a telegraph disappears without its release.
  *  @param {number} handle */
 function stop(handle){
  const e=resolve(handle);if(e<0)return false;
  const def=iDef[e];
  for(let li=0;li<def.layers.length;li++){
   const slot=iSlot[e*L+li]-1,l=def.layers[li];
   if(slot<0)continue;
   if(l.kind===K.beam&&beamEnd[slot]>now){beam[slot*STRIDE.beam+7]=Math.max(1,now-beam[slot*STRIDE.beam+3]+2);beamEnd[slot]=now+2;touch(dirty.beam,slot);}
   else if(l.kind===K.decal&&l.telegraph&&flatEnd[slot]>now){flat[slot*STRIDE.flat+3]=-1e9;flatEnd[slot]=-1e9;touch(dirty.flat,slot);}
   else if(l.kind===K.ribbon&&rAlive[slot]&&rOwner[slot]===handle)rEnd[slot]=Math.min(rEnd[slot],now+N);
   else if(l.kind===K.light&&lOn[slot]&&lHeld[slot]){lLife[slot]=Math.max(1,now-lStart[slot]+4);}
   else if(l.kind===K.distortion&&cap.distorts&&distortEnd[slot]>now&&l.fillSpan){distort[slot*STRIDE.distort+7]=Math.max(1,now-distort[slot*STRIDE.distort+3]+6);distortEnd[slot]=now+6;touch(dirty.distort,slot);}
  }
  release(e);return true;
 }

 // ---------- ribbons, rebuilt each frame from analytic paths or a short history ----------
 let qx=0,qy=0,qz=0;
 function pathPoint(r,t){
  const at=r*3,u=Math.min(1,Math.max(0,t)),h=rArc[r]*4*u*(1-u);
  qx=rFrom[at]+(rTo[at]-rFrom[at])*u+U[0]*h;qy=rFrom[at+1]+(rTo[at+1]-rFrom[at+1])*u+U[1]*h;qz=rFrom[at+2]+(rTo[at+2]-rFrom[at+2])*u+U[2]*h;
 }
 const point=new Float32Array(N*3);
 function ribbons(time,camX,camY,camZ){
  let live=0;
  for(let r=0;r<R;r++){
   if(!rAlive[r])continue;
   const base=r*N*2;
   if(time>=rEnd[r]){
    rAlive[r]=0;ribbonPosition.fill(0,base*3,(base+N*2)*3);ribbonColor.fill(0,base*4,(base+N*2)*4);dirty.ribbon=true;continue;
   }
   live++;dirty.ribbon=true;
   const age=time-rStart[r],c=r*6;let fade=1;
   if(rMode[r]===0){
    const life=rSpan[r],head=1-(1-Math.min(1,age/rSweep[r]))**2,tail=Math.min(head,Math.max(0,(age-1.5)/(life-1.5))**1.6);
    const yaw=rYaw[r],sn=Math.sin(yaw),cs=Math.cos(yaw),Dx=sn+F[0]*cs,Dy=F[1]*cs,Dz=F[2]*cs,Sx=cs-F[0]*sn,Sy=-F[1]*sn,Sz=-F[2]*sn;
    fade=1-(age/life)**2;
    for(let i=0;i<N;i++){
     const s=i/(N-1),a=rA0[r]+(rA1[r]-rA0[r])*(tail+(head-tail)*s),ca=Math.cos(a),sa=Math.sin(a);
     // Radial direction; the band is widest at the head and lies in the ground plane.
     const nx=Dx*ca+Sx*sa,ny=Dy*ca+Sy*sa,nz=Dz*ca+Sz*sa,w=rW1[r]+(rW0[r]-rW1[r])*s*Math.min(1,(1-s)*5+.25),rad=rRadius[r];
     const v=(base+i*2)*3,at=r*3;
     ribbonPosition[v]=rFrom[at]+nx*(rad-w*.85);ribbonPosition[v+1]=rFrom[at+1]+ny*(rad-w*.85);ribbonPosition[v+2]=rFrom[at+2]+nz*(rad-w*.85);
     ribbonPosition[v+3]=rFrom[at]+nx*(rad+w*.15);ribbonPosition[v+4]=rFrom[at+1]+ny*(rad+w*.15);ribbonPosition[v+5]=rFrom[at+2]+nz*(rad+w*.15);
    }
   }else{
    if(rMode[r]===1){
     const span=rSpan[r],headT=Math.min(age,span),tailT=Math.max(0,Math.min(span,age-rTrail[r]));
     for(let i=0;i<N;i++){pathPoint(r,(tailT+(headT-tailT)*i/(N-1))/span);point[i*3]=qx;point[i*3+1]=qy;point[i*3+2]=qz;}
    }else{
     for(let i=0;i<N*3;i++)point[i]=rHistory[r*N*3+i];
     fade=Math.min(1,(rEnd[r]-time)/N*2);
    }
    for(let i=0;i<N;i++){
     const a=Math.max(0,i-1)*3,b=Math.min(N-1,i+1)*3,p=i*3,s=i/(N-1);
     const tx=point[b]-point[a],ty=point[b+1]-point[a+1],tz=point[b+2]-point[a+2];
     // Face the camera, or lie on the ground for a wide ground streak.
     const ex=rFlat[r]?U[0]:camX-point[p],ey=rFlat[r]?U[1]:camY-point[p+1],ez=rFlat[r]?U[2]:camZ-point[p+2];
     let nx=ty*ez-tz*ey,ny=tz*ex-tx*ez,nz=tx*ey-ty*ex;const nl=Math.hypot(nx,ny,nz);
     const w=nl>1e-6?(rW1[r]+(rW0[r]-rW1[r])*s)*.5/nl:0;nx*=w;ny*=w;nz*=w;
     const v=(base+i*2)*3;
     ribbonPosition[v]=point[p]-nx;ribbonPosition[v+1]=point[p+1]-ny;ribbonPosition[v+2]=point[p+2]-nz;
     ribbonPosition[v+3]=point[p]+nx;ribbonPosition[v+4]=point[p+1]+ny;ribbonPosition[v+5]=point[p+2]+nz;
    }
   }
   for(let i=0;i<N;i++){
    const s=i/(N-1),a=fade*s**1.3,v=(base+i*2)*4;
    const cr=(rColor[c+3]+(rColor[c]-rColor[c+3])*s)*a,cg=(rColor[c+4]+(rColor[c+1]-rColor[c+4])*s)*a,cb=(rColor[c+5]+(rColor[c+2]-rColor[c+5])*s)*a,hot=rHot[r]*a*s;
    ribbonColor[v]=ribbonColor[v+4]=cr;ribbonColor[v+1]=ribbonColor[v+5]=cg;ribbonColor[v+2]=ribbonColor[v+6]=cb;ribbonColor[v+3]=ribbonColor[v+7]=hot;
   }
  }
  stat.ribbons=live;
 }
 function ribbonTick(){
  for(let r=0;r<R;r++){
   if(!rAlive[r]||rMode[r]!==2)continue;
   const e=resolve(rOwner[r]),h=r*N*3,at=r*3;
   rHistory.copyWithin(h,h+3,h+N*3);
   if(e>=0){rHistory[h+N*3-3]=iPos[e*3]+rFrom[at];rHistory[h+N*3-2]=iPos[e*3+1]+rFrom[at+1];rHistory[h+N*3-1]=iPos[e*3+2]+rFrom[at+2];}
  }
 }

 /** Advance to a simulation tick. `alpha` is the render fraction of the next tick (0..1).
  *  The camera position is only used to face trails at the viewer.
  *  @param {number} simTick @param {number} [alpha] @param {number} [camX] @param {number} [camY] @param {number} [camZ] */
 function update(simTick,alpha=0,camX=0,camY=1e4,camZ=0){
  const time=simTick+alpha;
  if(!started||simTick<lastTick||simTick-lastTick>240){
   // A new run or a long pause: nothing half-played survives it.
   if(started)reset();
   started=true;lastTick=simTick;
  }
  for(let tick=Math.max(lastTick+1,simTick-15);tick<=simTick;tick++)ribbonTick();
  let live=0;
  for(let e=0;e<E;e++){
   if(!iAlive[e])continue;
   for(let tick=Math.max(iCursor[e]+1,simTick-90);tick<=simTick;tick++){now=tick;step(e,tick);}
   iCursor[e]=Math.max(iCursor[e],simTick);
   if(simTick>=iEnd[e])release(e);else live++;
  }
  now=simTick;lastTick=simTick;stat.effects=live;
  ribbons(time,camX,camY,camZ);
  // lights
  let lit=0;
  for(let i=0;i<cap.lights;i++){
   if(!lOn[i])continue;
   const u=(time-lStart[i])/lLife[i],light=lights[i];
   if(u>=1){lOn[i]=0;light.intensity=0;continue;}
   lit++;
   const e=lOwner[i]>=0?resolve(lOwner[i]):-1;
   if(e>=0){frame(e,simTick);light.x=fx_;light.y=fy;light.z=fz;}
   light.intensity=lBase[i]*(lHeld[i]?Math.min(1,(1-u)*lLife[i]/4,(time-lStart[i])/2):(1-u)*(1-u));
  }
  stat.lights=lit;
  // camera
  const trauma=Math.max(0,traumaValue-.03*Math.max(0,time-traumaTick)),shake=reduced?0:trauma*trauma;
  camera.trauma=reduced?0:trauma;
  camera.x=shake*(Math.sin(time*1.93)+.6*Math.sin(time*3.37+1.3))/1.6||0;
  camera.y=shake*(Math.sin(time*2.31+2.1)+.6*Math.sin(time*4.03+.4))/1.6||0;
  camera.roll=shake*Math.sin(time*1.57+4.2)||0;
  camera.zoom=reduced?0:zoomValue*Math.exp(-.12*Math.max(0,time-zoomTick));
  camera.hitStop=Math.max(0,hitUntil-time);
  // screen
  let flash=0,vignette=0,fringe=0,lines=0;
  for(let i=0;i<cap.pulses;i++){
   if(!pOn[i])continue;
   const age=time-pStart[i],u=age/pLife[i];
   if(u>=1){pOn[i]=0;continue;}
   const pop=u<.15?u/.15:(1-(u-.15)/.85)**2,hold=Math.max(0,Math.min(1,age/4,(pLife[i]-age)/6));
   flash=Math.max(flash,pValue[i*4]*pop);vignette=Math.max(vignette,pValue[i*4+1]*hold);fringe=Math.max(fringe,pValue[i*4+2]*hold);lines=Math.max(lines,pValue[i*4+3]*hold);
  }
  screen.flash=Math.min(flash,reduced?FLASH.reducedCap:FLASH.luminanceCap);screen.vignette=vignette;screen.fringe=fringe;screen.speedLines=lines;
  if(screen.flash>stat.flashPeak)stat.flashPeak=screen.flash;
  return time;
 }
 function reset(){
  for(let e=0;e<E;e++)if(iAlive[e])release(e);
  kill(sprite,STRIDE.sprite);kill(mesh,STRIDE.mesh);kill(beam,STRIDE.beam);kill(flat,STRIDE.flat);kill(distort,STRIDE.distort);
  until.sprite=until.mesh=until.beam=until.flat=until.distort=-1e9;
  spriteEnd.fill(-1e9);meshEnd.fill(-1e9);beamEnd.fill(-1e9);flatEnd.fill(-1e9);distortEnd.fill(-1e9);
  dirty.sprite[0]=dirty.mesh[0]=dirty.beam[0]=dirty.flat[0]=dirty.distort[0]=0;
  dirty.sprite[1]=cap.sprites-1;dirty.mesh[1]=Math.max(0,cap.meshes-1);dirty.beam[1]=cap.beams-1;dirty.flat[1]=cap.flats-1;dirty.distort[1]=Math.max(0,cap.distorts-1);
  rAlive.fill(0);rEnd.fill(-1e9);ribbonPosition.fill(0);ribbonColor.fill(0);dirty.ribbon=true;
  lOn.fill(0);for(const light of lights)light.intensity=0;
  pOn.fill(0);flashTicks.fill(-1e9);traumaValue=zoomValue=0;traumaTick=zoomTick=-1e9;hitUntil=-1e9;cueCount=0;
 }
 /** Live counts. The same object every call. */
 function stats(){
  let n=0;for(let i=0;i<cap.sprites;i++)if(spriteEnd[i]>now)n++;stat.particles=n;
  n=0;for(let i=0;i<cap.meshes;i++)if(meshEnd[i]>now)n++;stat.meshes=n;
  n=0;for(let i=0;i<cap.beams;i++)if(beamEnd[i]>now)n++;stat.beams=n;
  n=0;for(let i=0;i<cap.flats;i++)if(flatEnd[i]>now)n++;stat.flats=n;
  n=0;for(let i=0;i<cap.distorts;i++)if(distortEnd[i]>now)n++;stat.distortions=n;
  stat.tier=activeTier;stat.reducedMotion=reduced;
  return stat;
 }
 /** Hand every cue since the last call to the audio layer. @param {(cue:{sound:string,haptic:number[]|null,effect:string,variant:string,x:number,y:number,z:number,tick:number})=>void} [each] */
 function drainCues(each){const n=cueCount;if(each)for(let i=0;i<n;i++)each(cues[i]);cueCount=0;return n;}
 /** Step to another tier without reallocating: only tiers at or below the one the pools were made for. */
 function setTier(name){
  const next=TIERS[name];
  if(!next||next.pct>tier.pct)return false;
  activeTier=name;active=compiled[TIER_NAMES.indexOf(name)*2+(reduced?1:0)];return true;
 }
 function setReducedMotion(value){reduced=!!value;active=compiled[TIER_NAMES.indexOf(activeTier)*2+(reduced?1:0)];}
 /** Layers the active tier dropped from an effect (ids), for the demo and the tests. */
 const droppedOf=name=>fit(table[name],activeTier).dropped;
 return {cap,tier,cell,plane,unit,up:U,forward:F,sprite,mesh,beam,flat,distort,ribbonPosition,ribbonColor,ribbonUv,ribbonIndex,dirty,until,lights,camera,screen,
  spawn,move,stop,update,reset,stats,drainCues,setTier,setReducedMotion,droppedOf,names:()=>Object.keys(table),
  /** Ribbons alive at the last update, and the tick of that update. */
  ribbonsLive:()=>stat.ribbons,time:()=>now};
}
