// One audio layer for the flight, the planet and the race (directive V2.0, package K-1).
// No dependencies, no build step, no DOM writes, no drawing. Audio must never stop play: every
// public call is safe before unlock, without Web Audio, with missing files and after dispose.
//
// The same file serves the flight (SheeT src/audio-layer.js), the planet and the race, byte for
// byte (test: orbit/test/audio-layer.test.mjs). Reference: docs/abyss/AUDIO_LAYER.md.
//
// Graph:  voice -> [panner] -> bus(effects|interface|stingers) -> master -> limiter -> destination
//         stem  -> track    -> bus(music) -> duck ------------------^
// Clock:  every time below is the audio context's clock in seconds unless a name ends in Ms.

export const AUDIO_KEY='__abyssAudio';
export const BUSES=Object.freeze(['music','effects','interface','stingers']);
/** `sound` and `volume` are the keys SheeT src/settings.js already stores; the rest are B-6 and K-6. */
export const DEFAULT_SETTINGS=Object.freeze({sound:true,volume:.8,music:.7,effects:1,interface:.8,silentMode:false});
/** Voice budget per category. `steal`: who makes room when the category is full. `retrigger`: the
 *  default minimum time in seconds between two starts of the same sound name. */
export const CATEGORIES=Object.freeze({
 weapon:Object.freeze({bus:'effects',limit:6,steal:'oldest',retrigger:.05}),
 impact:Object.freeze({bus:'effects',limit:8,steal:'quietest',retrigger:.04}),
 ability:Object.freeze({bus:'effects',limit:4,steal:'oldest',retrigger:.08}),
 pickup:Object.freeze({bus:'effects',limit:4,steal:'oldest',retrigger:.045}),
 alarm:Object.freeze({bus:'effects',limit:2,steal:'oldest',retrigger:.25}),
 engine:Object.freeze({bus:'effects',limit:3,steal:'oldest',retrigger:0}),
 ambience:Object.freeze({bus:'effects',limit:2,steal:'oldest',retrigger:0}),
 ui:Object.freeze({bus:'interface',limit:3,steal:'oldest',retrigger:.03}),
 voice:Object.freeze({bus:'stingers',limit:1,steal:'oldest',retrigger:.2}),
 stinger:Object.freeze({bus:'stingers',limit:2,steal:'oldest',retrigger:.2}),
 // Synthesised music (the race's procedural beat) until K-2 delivers files: ducked with the rest.
 score:Object.freeze({bus:'music',limit:10,steal:'oldest',retrigger:0}),
});
export const MUSIC_STATES=Object.freeze(['calm','combat','boss']);

/**
 * @typedef {{sound?:boolean,volume?:number,music?:number,effects?:number,interface?:number,stingers?:number,silentMode?:boolean}} AudioSettings
 * @typedef {{kind:'tone'|'noise'|'click'|'drone',freq?:number,to?:number,duration?:number,type?:string,gain?:number,delay?:number,attack?:number,from?:number,filter?:string,lfo?:{freq:number,depth:number}}} SynthLayer
 * @typedef {{url?:string,start?:number,duration?:number,synth?:SynthLayer[]|((params:any,random:()=>number)=>SynthLayer[]),category?:string,gain?:number,rate?:number,minInterval?:number,loop?:boolean,duck?:number|number[]}} SoundDef
 * @typedef {{x?:number,gain?:number,rate?:number,category?:string,at?:number,delay?:number,retrigger?:number,loop?:boolean,params?:any}} PlayOptions
 * @typedef {{id:number,name:string,active:()=>boolean,stop:(fadeMs?:number)=>void,set:(patch:{gain?:number,rate?:number,freq?:number,x?:number},ms?:number)=>void}} VoiceHandle
 * @typedef {{bpm?:number,beatsPerBar?:number,stems?:Record<string,string|{url:string,gain?:number}>,mix?:Record<string,string[]>,gain?:number,stream?:boolean,loop?:boolean}} TrackDef
 * @typedef {{contextFactory?:()=>any,settings?:AudioSettings,document?:any,navigator?:any,fetch?:(url:string)=>Promise<any>,createAudio?:()=>any,setTimeout?:(fn:()=>void,ms:number)=>any,random?:()=>number,categories?:Record<string,{bus:string,limit:number,steal?:string,retrigger?:number}>,panWidth?:number,base?:string}} LayerOptions
 */

/** @param {number} v  @param {number} [lo]  @param {number} [hi] */
const clamp=(v,lo=0,hi=1)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):lo;
/** @param {number|undefined} ms  @param {number} fallback */
const seconds=(ms,fallback)=>Math.max(0,Number.isFinite(ms)?/** @type {number} */(ms)/1000:fallback);

/** Create a layer. Nothing is heard until `unlock()` is called from a user gesture.
 *  @param {LayerOptions} [options] */
export function createAudioLayer(options={}){
 const doc=options.document??globalThis.document,nav=options.navigator??globalThis.navigator;
 const later=options.setTimeout??globalThis.setTimeout?.bind(globalThis),random=options.random??Math.random;
 /** @type {Record<string,{bus:string,limit:number,steal?:string,retrigger?:number}>} */
 const cats={...CATEGORIES,...options.categories};
 const panWidth=clamp(options.panWidth??.8);
 /** @type {Required<AudioSettings>} */
 const settings={...DEFAULT_SETTINGS,stingers:NaN};
 /** @type {Record<string,number>} */
 const trims={music:1,effects:1,interface:1,stingers:1};
 /** @type {any} */ let ctx=null;
 /** @type {any} */ let master=null;
 /** @type {any} */ let limiter=null;
 /** @type {any} */ let duckGain=null;
 /** @type {Record<string,any>} */ const buses={};
 let dead=false,disposed=false,unlocked=false,muted=false,session='unset',voiceId=0;
 /** @type {any} */ let noiseBuffer=null;
 /** @type {Map<string,any>} */ const sounds=new Map();
 /** @type {Map<string,{promise:Promise<any>,buffer:any,failed:boolean}>} */ const files=new Map();
 /** @type {any[]} */ let voices=[];
 /** @type {Map<string,number>} */ const lastStart=new Map();
 /** @type {{depth:number,s:number,a:number,h:number,e:number}[]} */ let ducks=[];
 const counters={played:0,stolen:0,missing:0,throttled:0,limit:0,suspended:0,muted:0,error:0};
 /** @type {Map<string,number>} */ const missingNames=new Map();
 /** @type {Map<string,any>} */ const tracks=new Map();
 /** @type {any} */ let current=null;
 let musicState='calm';

 // ---- context, graph, settings ----
 function ensure(){
  if(ctx||dead||disposed)return ctx;
  try{
   const make=options.contextFactory??(()=>{
    const C=globalThis.AudioContext??/** @type {any} */(globalThis).webkitAudioContext;
    return C?new C({latencyHint:'interactive'}):null;
   });
   const made=make();
   if(!made||typeof made.createGain!=='function'){dead=true;return null;}
   master=made.createGain();
   // A limiter, not a colour: only the peaks of stacked voices are touched.
   if(typeof made.createDynamicsCompressor==='function'){
    limiter=made.createDynamicsCompressor();
    const set=(/** @type {string} */k,/** @type {number} */v)=>{try{limiter[k].value=v;}catch{}};
    set('threshold',-3);set('knee',0);set('ratio',20);set('attack',.003);set('release',.25);
    master.connect(limiter);limiter.connect(made.destination);
   }else master.connect(made.destination);
   duckGain=made.createGain();duckGain.connect(master);
   for(const name of BUSES){const g=made.createGain();g.connect(name==='music'?duckGain:master);buses[name]=g;}
   ctx=made;applyMix(true);
  }catch{ctx=null;dead=true;}
  return ctx;
 }
 /** @param {any} param  @param {number} value  @param {number} [tc] */
 function glide(param,value,tc=.02){
  try{
   if(ctx&&typeof param.setTargetAtTime==='function')param.setTargetAtTime(value,ctx.currentTime,Math.max(.001,tc));
   else param.value=value;
  }catch{try{param.value=value;}catch{}}
 }
 /** @param {string} bus */
 function busLevel(bus){
  // Stingers and callouts have no slider of their own in B-6: they follow the louder of the two.
  const base=bus==='stingers'?(Number.isFinite(settings.stingers)?settings.stingers:Math.max(settings.music,settings.effects)):/** @type {any} */(settings)[bus];
  return clamp(base)*clamp(trims[bus],0,4);
 }
 const masterLevel=()=>settings.sound&&!muted?clamp(settings.volume):0;
 /** @param {boolean} [instant] */
 function applyMix(instant){
  if(!ctx)return;
  if(instant){master.gain.value=masterLevel();for(const b of BUSES)buses[b].gain.value=busLevel(b);return;}
  glide(master.gain,masterLevel());for(const b of BUSES)glide(buses[b].gain,busLevel(b));
 }
 // K-6. 'ambient' follows the iPhone's ring switch; 'playback' plays through it.
 function applySession(){
  try{
   const s=nav?.audioSession;
   if(s&&'type' in s){s.type=settings.silentMode?'playback':'ambient';session=String(s.type);}
   else session='unsupported';
  }catch{session='unsupported';}
 }
 /** Copy the keys this layer knows from a settings object (other keys are ignored).
  *  @param {AudioSettings|null|undefined} patch */
 function setSettings(patch){
  if(!patch||disposed)return;
  const was=settings.silentMode;
  if(typeof patch.sound==='boolean')settings.sound=patch.sound;
  if(typeof patch.silentMode==='boolean')settings.silentMode=patch.silentMode;
  for(const k of /** @type {const} */(['volume','music','effects','interface','stingers'])){
   const v=patch[k];if(typeof v==='number'&&Number.isFinite(v))settings[k]=clamp(v);
  }
  applyMix();
  if(was!==settings.silentMode||session==='unset')applySession();
  if(!settings.sound)stopAll({sustained:true});
 }
 /** A run-time multiplier on one bus, on top of the player's setting (a paused race lowers music).
  *  @param {string} bus  @param {number} value  @param {number} [ms] */
 function trim(bus,value,ms=120){
  if(!(bus in trims))return;
  trims[bus]=clamp(value,0,4);
  if(ctx)glide(buses[bus].gain,busLevel(bus),seconds(ms,.12)/3);
 }
 /** @param {boolean} [on] */
 function mute(on=true){muted=Boolean(on);applyMix();}

 // ---- ducking ----
 /** @param {{depth:number,s:number,a:number,h:number,e:number}} d  @param {number} t */
 const envelope=(d,t)=>t<=d.s?1:t<d.a?1+(d.depth-1)*(t-d.s)/(d.a-d.s):t<=d.h?d.depth:t<d.e?d.depth+(1-d.depth)*(t-d.h)/(d.e-d.h):1;
 /** @param {number} t */
 const duckAt=t=>{let v=1;for(const d of ducks)v=Math.min(v,envelope(d,t));return v;};
 /** Lower the music bus by `amount` (0..1) and restore it. Overlapping ducks take the deepest.
  *  @param {number} [amount]  @param {number} [attackMs]  @param {number} [holdMs]  @param {number} [releaseMs]  @param {number} [at]
  *  @returns {number} the context time at which the music is back at full level, 0 when inert */
 function duck(amount=.5,attackMs=40,holdMs=300,releaseMs=400,at){
  if(!ensure())return 0;
  try{
   const now=ctx.currentTime,s=Math.max(now,at??now),a=s+Math.max(.001,seconds(attackMs,.04));
   const h=a+seconds(holdMs,.3),e=h+Math.max(.001,seconds(releaseMs,.4));
   ducks=ducks.filter(d=>d.e>now);ducks.push({depth:1-clamp(amount),s,a,h,e});
   const times=[...new Set(ducks.flatMap(d=>[d.s,d.a,d.h,d.e]))].filter(t=>t>now).sort((x,y)=>x-y);
   const p=duckGain.gain;
   p.cancelScheduledValues(now);p.setValueAtTime(duckAt(now),now);
   for(const t of times)p.linearRampToValueAtTime(duckAt(t),t);
   return Math.max(...ducks.map(d=>d.e));
  }catch{counters.error++;return 0;}
 }

 // ---- loading ----
 /** @param {string} url  @param {string} [base] */
 function resolve(url,base){
  const b=base??options.base;
  if(!b)return url;
  try{return new URL(url,b).href;}catch{return url;}
 }
 /** @param {string} url */
 function loadFile(url){
  const had=files.get(url);
  if(had&&!had.failed)return had.promise;
  /** @type {{promise:Promise<any>,buffer:any,failed:boolean}} */
  const entry={promise:Promise.resolve(null),buffer:null,failed:false};
  entry.promise=(async()=>{
   try{
    const get=options.fetch??globalThis.fetch?.bind(globalThis);
    if(!ensure()||!get)throw Error('audio unavailable');
    const response=await get(url);
    if(!response||response.ok===false)throw Error('sound unavailable');
    const bytes=await response.arrayBuffer();
    // Safari's older callback form and the promise form, whichever answers.
    entry.buffer=await new Promise((done,fail)=>{
     const p=ctx.decodeAudioData(bytes,done,fail);
     if(p&&typeof p.then==='function')p.then(done,fail);
    });
    if(!entry.buffer)throw Error('sound undecoded');
    return entry.buffer;
   }catch{entry.failed=true;entry.buffer=null;return null;}
  })();
  files.set(url,entry);
  return entry.promise;
 }
 /** Register one sound: a synth recipe, or a file (whole, or a slice of a sprite file).
  *  @param {string} name  @param {string|SoundDef} def  @param {{base?:string}} [opts] */
 function define(name,def,opts={}){
  if(disposed)return Promise.resolve(false);
  const d=typeof def==='string'?{url:def}:{...def};
  /** @type {any} */
  const record={...d,name,state:'ready',buffer:null,promise:Promise.resolve(true)};
  sounds.set(name,record);
  if(d.synth)return record.promise;
  if(!d.url){record.state='failed';record.promise=Promise.resolve(false);return record.promise;}
  record.url=resolve(d.url,opts.base);record.state='loading';
  record.promise=loadFile(record.url).then(buffer=>{
   record.buffer=buffer;record.state=buffer?'ready':'failed';return Boolean(buffer);
  });
  return record.promise;
 }
 /** Fetch and decode a manifest: `{name: url | {url,start,duration,...} | {synth:[...]}}`.
  *  Never rejects; a file that fails is listed and stays silent.
  *  @param {Record<string,string|SoundDef>} manifest  @param {{base?:string}} [opts]
  *  @returns {Promise<{loaded:string[],failed:string[]}>} */
 async function load(manifest,opts={}){
  /** @type {string[]} */ const loaded=[];
  /** @type {string[]} */ const failed=[];
  try{
   const names=Object.keys(manifest||{});
   const results=await Promise.all(names.map(n=>define(n,manifest[n],opts).catch(()=>false)));
   names.forEach((n,i)=>(results[i]?loaded:failed).push(n));
  }catch{counters.error++;}
  return {loaded,failed};
 }
 /** Resolves when the named sounds (default: all) have finished decoding or failed. Never rejects.
  *  A stage loader waits on this before a cut (5.2).
  *  @param {string[]} [names]  @param {{timeoutMs?:number}} [opts]
  *  @returns {Promise<{ok:boolean,missing:string[]}>} */
 async function ready(names,opts={}){
  const list=names??[...sounds.keys()];
  const report=()=>{const missing=list.filter(n=>sounds.get(n)?.state!=='ready');return {ok:!missing.length,missing};};
  try{
   const all=Promise.all(list.map(n=>sounds.get(n)?.promise??false));
   if(opts.timeoutMs&&later)await Promise.race([all,new Promise(done=>later(()=>done(null),/** @type {number} */(opts.timeoutMs)))]);
   else await all;
  }catch{}
  return report();
 }
 /** @param {string} name */
 const has=name=>sounds.get(name)?.state==='ready';

 // ---- voices ----
 /** @param {any} v */
 function release(v){
  if(v.ended)return;
  v.ended=true;
  const i=voices.indexOf(v);if(i>=0)voices.splice(i,1);
 }
 /** @param {any} v */
 function close(v){
  release(v);
  if(v.closed)return;
  v.closed=true;
  try{for(const n of v.nodes)n.disconnect();}catch{}
 }
 /** @param {number} now */
 function prune(now){
  for(let i=voices.length-1;i>=0;i--)if(voices[i].endsAt<=now)close(voices[i]);
 }
 /** @param {any} v  @param {number} fade seconds */
 function fadeOut(v,fade){
  release(v);
  try{
   const now=ctx.currentTime;
   v.out.gain.cancelScheduledValues?.(now);
   v.out.gain.setTargetAtTime(0,now,Math.max(.002,fade/3));
   for(const s of v.sources)try{s.stop(now+fade+.02);}catch{}
   if(!v.sources.length)close(v);
  }catch{close(v);}
 }
 /** @param {number|undefined} x  @returns {any} */
 function makePanner(x){
  if(x==null||!Number.isFinite(x))return null;
  const pan=(clamp(x)*2-1)*panWidth;
  if(typeof ctx.createStereoPanner==='function'){const n=ctx.createStereoPanner();n.pan.value=pan;return n;}
  if(typeof ctx.createPanner==='function'){
   const n=ctx.createPanner();n.panningModel='equalpower';
   n.setPosition?.(pan,0,1-Math.abs(pan));return n;
  }
  return null;
 }
 function noiseSource(){
  if(!noiseBuffer){
   noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
   const d=noiseBuffer.getChannelData(0);
   for(let i=0;i<d.length;i++)d[i]=random()*2-1;
  }
  const src=ctx.createBufferSource();src.buffer=noiseBuffer;return src;
 }
 /** Build one synth layer into a voice. Returns the time it ends (Infinity for a drone).
  *  @param {any} v  @param {SynthLayer} L  @param {number} when */
 function buildLayer(v,L,when){
  const t=when+(L.delay??0),g=ctx.createGain(),level=Math.max(.0001,L.gain??.15);
  g.connect(v.out);v.nodes.push(g);
  if(L.kind==='noise'){
   const d=L.duration??.25,src=noiseSource(),f=ctx.createBiquadFilter();
   f.type=L.filter??'lowpass';f.frequency.setValueAtTime(L.from??1800,t);
   f.frequency.exponentialRampToValueAtTime(Math.max(20,L.to??200),t+d);
   g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
   src.connect(f);f.connect(g);src.start(t);src.stop(t+d);
   v.nodes.push(src,f);v.sources.push(src);
   return t+d;
  }
  const osc=ctx.createOscillator(),freq=Math.max(1,L.freq??440);
  osc.type=L.type??(L.kind==='click'?'square':'sine');
  osc.frequency.setValueAtTime(freq,t);
  osc.connect(g);v.nodes.push(osc);v.sources.push(osc);v.freqs.push({param:osc.frequency,base:freq});
  if(L.kind==='drone'){
   g.gain.setValueAtTime(.0001,t);g.gain.setTargetAtTime(level,t,.02);
   if(L.lfo){
    const lfo=ctx.createOscillator(),depth=ctx.createGain();
    lfo.frequency.value=L.lfo.freq;depth.gain.value=L.lfo.depth;
    lfo.connect(depth);depth.connect(osc.frequency);lfo.start(t);
    v.nodes.push(lfo,depth);v.sources.push(lfo);
   }
   osc.start(t);
   return Infinity;
  }
  const d=L.duration??(L.kind==='click'?.04:.13),attack=L.attack??(L.kind==='click'?.002:.012);
  if(L.to&&L.to!==freq)osc.frequency.exponentialRampToValueAtTime(Math.max(1,L.to),t+d);
  if(attack>0){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+Math.min(attack,d/2));}
  else g.gain.setValueAtTime(level,t);
  g.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.start(t);osc.stop(t+d+.02);
  return t+d+.02;
 }
 /** @param {any} v  @returns {VoiceHandle} */
 const handle=v=>({
  id:v.id,name:v.name,
  active:()=>!v.ended,
  stop:(fadeMs=30)=>{if(!v.ended&&ctx)fadeOut(v,seconds(fadeMs,.03));},
  set:(patch,ms=60)=>{
   if(v.ended||!ctx||!patch)return;
   const tc=Math.max(.001,seconds(ms,.06)/3);
   try{
    if(typeof patch.gain==='number'){v.gain=Math.max(0,patch.gain)*v.baseGain;glide(v.out.gain,v.gain,tc);}
    if(typeof patch.rate==='number')for(const p of v.rates)glide(p,Math.max(.01,patch.rate),tc);
    if(typeof patch.freq==='number')for(const f of v.freqs)glide(f.param,Math.max(1,patch.freq),tc);
    if(typeof patch.x==='number'&&v.pan?.pan)glide(v.pan.pan,(clamp(patch.x)*2-1)*panWidth,tc);
   }catch{counters.error++;}
  },
 });
 /** @param {string} key  @param {any} def  @param {PlayOptions} opts  @returns {VoiceHandle|null} */
 function trigger(key,def,opts){
  if(!ctx||disposed){counters.suspended++;return null;}
  if(!settings.sound||muted){counters.muted++;return null;}
  // A suspended context does not advance its clock: anything started now would burst out on resume.
  if(ctx.state!=='running'){counters.suspended++;return null;}
  try{
   const category=opts.category??def.category??'impact',C=cats[category]??cats.impact;
   const now=ctx.currentTime,when=Math.max(now,opts.at??now+(opts.delay??0));
   const gap=opts.retrigger??def.minInterval??C.retrigger??0;
   if(gap>0&&when-(lastStart.get(key)??-Infinity)<gap-1e-9){counters.throttled++;return null;}
   prune(now);
   const gain=Math.max(0,(def.gain??1)*(opts.gain??1));
   const mine=voices.filter(v=>v.category===category);
   if(mine.length>=C.limit){
    let victim=mine[0];
    if(C.steal==='quietest'){
     for(const v of mine)if(v.gain<victim.gain)victim=v;
     // A new voice quieter than everything already sounding is the one to lose.
     if(victim.gain>gain){counters.limit++;return null;}
    }
    fadeOut(victim,.024);counters.stolen++;
   }
   const out=ctx.createGain();out.gain.value=gain;
   const pan=makePanner(opts.x),bus=buses[C.bus]??buses.effects;
   if(pan){out.connect(pan);pan.connect(bus);}else out.connect(bus);
   /** @type {any} */
   const v={id:++voiceId,name:key,category,gain,baseGain:def.gain??1,startedAt:when,endsAt:Infinity,out,pan,nodes:pan?[out,pan]:[out],sources:[],rates:[],freqs:[],ended:false,closed:false};
   const rate=Math.max(.01,(def.rate??1)*(opts.rate??1));
   if(def.synth){
    const layers=typeof def.synth==='function'?def.synth(opts.params??{},random):def.synth;
    let end=when,last=null;
    for(const L of layers||[]){
     const scaled=rate===1?L:{...L,freq:L.freq&&L.freq*rate,to:L.to&&L.to*rate};
     const before=v.sources.length,e=buildLayer(v,scaled,when);
     if(e>=end){end=e;last=v.sources[before];}
    }
    if(!v.sources.length){close(v);counters.error++;return null;}
    v.endsAt=end+.05;
    if(last&&end!==Infinity)last.onended=()=>close(v);
   }else{
    const src=ctx.createBufferSource(),loop=Boolean(opts.loop??def.loop);
    src.buffer=def.buffer;src.loop=loop;
    if(src.playbackRate){src.playbackRate.value=rate;v.rates.push(src.playbackRate);}
    src.connect(out);v.nodes.push(src);v.sources.push(src);
    const sliced=Number.isFinite(def.start)&&Number.isFinite(def.duration);
    const length=sliced?def.duration:def.buffer.duration??0;
    if(sliced&&loop){src.loopStart=def.start;src.loopEnd=def.start+def.duration;src.start(when,def.start);}
    else if(sliced)src.start(when,def.start,def.duration);
    else src.start(when);
    v.endsAt=loop?Infinity:when+length/rate+.05;
    src.onended=()=>close(v);
   }
   voices.push(v);lastStart.set(key,when);counters.played++;
   if(def.duck){const a=Array.isArray(def.duck)?def.duck:[def.duck];duck(a[0],a[1],a[2],a[3],when);}
   return handle(v);
  }catch{counters.error++;return null;}
 }
 /** Play a loaded or defined sound. An unknown, unloaded or failed name is a counted no-op.
  *  `x` is the screen position 0 (left) to 1 (right); `at` is a context time; `rate` 1 is normal.
  *  @param {string} name  @param {PlayOptions} [opts]  @returns {VoiceHandle|null} */
 function play(name,opts={}){
  const def=sounds.get(name);
  if(!def||(!def.synth&&!def.buffer)){
   counters.missing++;
   if(missingNames.size<64||missingNames.has(name))missingNames.set(name,(missingNames.get(name)??0)+1);
   return null;
  }
  return trigger(name,def,opts||{});
 }
 /** Play synth layers that have no name (a runtime keeping its old inline cues).
  *  `opts.key` names the voice for the retrigger interval and for stats.
  *  @param {SynthLayer|SynthLayer[]} layers  @param {PlayOptions&{key?:string}} [opts]  @returns {VoiceHandle|null} */
 function synth(layers,opts={}){
  const list=Array.isArray(layers)?layers:[layers];
  return trigger(opts.key??'synth.'+(list[0]?.kind??'tone'),{synth:list},opts);
 }
 /** @param {Omit<SynthLayer,'kind'>} p  @param {PlayOptions&{key?:string}} [opts] */
 const tone=(p,opts)=>synth({...p,kind:'tone'},opts);
 /** @param {Omit<SynthLayer,'kind'>} p  @param {PlayOptions&{key?:string}} [opts] */
 const noise=(p,opts)=>synth({...p,kind:'noise'},opts);
 /** @param {Omit<SynthLayer,'kind'>} [p]  @param {PlayOptions&{key?:string}} [opts] */
 const click=(p={},opts)=>synth({...p,kind:'click'},{category:'ui',...opts});
 /** A held oscillator (beam hum, engine): returns a handle with `set({freq,gain})` and `stop()`.
  *  @param {Omit<SynthLayer,'kind'>} p  @param {PlayOptions&{key?:string}} [opts] */
 const drone=(p,opts)=>synth({...p,kind:'drone'},{category:'engine',...opts});
 /** Stop voices: all, one category, or only the held ones (loops and drones).
  *  @param {{category?:string,sustained?:boolean,fadeMs?:number}} [filter] */
 function stopAll(filter={}){
  if(!ctx)return;
  for(const v of [...voices]){
   if(filter.category&&v.category!==filter.category)continue;
   if(filter.sustained&&v.endsAt!==Infinity)continue;
   fadeOut(v,seconds(filter.fadeMs,.03));
  }
 }

 // ---- music ----
 /** @param {any} def  @param {string} state  @param {string} stem */
 const audible=(def,state,stem)=>def.mix?.[state]?def.mix[state].includes(stem):stem===state;
 /** @param {any} tr  @param {number} now */
 function nextBar(tr,now){
  const bar=60/tr.def.bpm*tr.def.beatsPerBar;
  if(now<=tr.t0)return tr.t0;
  return tr.t0+Math.ceil((now-tr.t0)/bar-1e-6)*bar;
 }
 /** @param {any} tr  @param {number} fade seconds */
 function startTrack(tr,fade){
  if(tr!==current||tr.started||!ctx)return;
  try{
   const now=ctx.currentTime;
   tr.t0=now+(tr.def.stream?0:.06);
   tr.gain=ctx.createGain();tr.gain.gain.value=0;tr.gain.connect(buses.music);
   tr.gain.gain.setValueAtTime(0,tr.t0);tr.gain.gain.linearRampToValueAtTime(tr.def.gain,tr.t0+Math.max(.005,fade));
   for(const [stem,s] of Object.entries(tr.def.stems)){
    try{
     /** @type {any} */
     const rec={base:s.gain,level:audible(tr.def,musicState,stem)?s.gain:0,gain:ctx.createGain()};
     if(tr.def.stream){
      const el=options.createAudio?options.createAudio():typeof Audio==='undefined'?null:new Audio();
      if(!el||typeof ctx.createMediaElementSource!=='function')continue;
      el.loop=tr.def.loop;el.preload='auto';el.src=s.url;
      rec.element=el;rec.node=ctx.createMediaElementSource(el);rec.node.connect(rec.gain);
      if(unlocked&&!doc?.hidden)el.play()?.catch?.(()=>{});
     }else{
      const buffer=files.get(s.url)?.buffer;
      if(!buffer)continue;
      const src=ctx.createBufferSource();src.buffer=buffer;src.loop=tr.def.loop;
      src.connect(rec.gain);src.start(tr.t0);rec.source=src;
     }
     rec.gain.gain.value=rec.level;rec.gain.connect(tr.gain);tr.stems.set(stem,rec);
    }catch{counters.error++;}
   }
   tr.state=musicState;tr.started=true;
  }catch{counters.error++;}
 }
 /** @param {any} tr  @param {number} fade seconds */
 function endTrack(tr,fade){
  tr.cancelled=true;
  if(!tr.started||!ctx)return;
  try{
   const now=ctx.currentTime,stopAt=now+fade+.05;
   tr.gain.gain.cancelScheduledValues?.(now);tr.gain.gain.setTargetAtTime(0,now,Math.max(.002,fade/3));
   const finish=()=>{
    try{for(const r of tr.stems.values()){r.element?.pause?.();r.node?.disconnect();r.source?.disconnect();r.gain.disconnect();}tr.gain.disconnect();}catch{}
   };
   let timed=false;
   for(const r of tr.stems.values()){
    if(r.source){try{r.source.stop(stopAt);}catch{}if(!timed){r.source.onended=finish;timed=true;}}
   }
   if(!timed){if(later)later(finish,(fade+.05)*1000);else finish();}
  }catch{counters.error++;}
 }
 const music={
  /** Register a track. Stems are named after the state they belong to (`calm`, `combat`, `boss`);
   *  `mix` lists the stems heard in a state when that is not one-to-one. Buffer stems must be the
   *  same length, a whole number of bars. `stream:true` plays each stem through an `<audio>` element
   *  (use it for a single long file; elements do not hold sample sync between stems).
   *  @param {string} name  @param {TrackDef} def  @param {{base?:string}} [opts] */
  define(name,def,opts={}){
   /** @type {Record<string,{url:string,gain:number}>} */ const stems={};
   for(const [k,s] of Object.entries(def?.stems??{})){
    if(!s)continue;
    const url=typeof s==='string'?s:s.url;
    if(url)stems[k]={url:resolve(url,opts.base),gain:typeof s==='string'?1:s.gain??1};
   }
   tracks.set(name,{bpm:Math.max(20,def?.bpm??120),beatsPerBar:Math.max(1,def?.beatsPerBar??4),stems,mix:def?.mix,gain:def?.gain??1,stream:Boolean(def?.stream),loop:def?.loop!==false});
  },
  /** Decode a track's stems ahead of `set` (5.2). Never rejects. Streamed tracks resolve at once.
   *  @param {string} name  @returns {Promise<boolean>} true when every stem decoded */
  async preload(name){
   const def=tracks.get(name);
   if(!def)return false;
   if(def.stream)return true;
   const got=await Promise.all(Object.values(def.stems).map((/** @type {any} */s)=>loadFile(s.url)));
   return got.every(Boolean);
  },
  /** Make a track the current one. The same name again is a no-op, so a second runtime asking for
   *  the track that is already playing lets it carry on. `null` or an unknown name fades to silence.
   *  @param {string|null} name  @param {{fadeMs?:number,state?:string}} [opts] */
  set(name,opts={}){
   if(disposed)return;
   if(opts.state)musicState=opts.state;
   if(current&&current.name===name){if(opts.state)music.state(opts.state);return;}
   const fade=seconds(opts.fadeMs,.8),def=name==null?null:tracks.get(name);
   if(current){endTrack(current,fade);current=null;}
   if(!def||!ensure())return;
   /** @type {any} */
   const tr={name,def,t0:0,started:false,cancelled:false,state:musicState,changeAt:0,stems:new Map(),gain:null};
   current=tr;
   const pending=def.stream?[]:Object.values(def.stems).map((/** @type {any} */s)=>files.get(s.url)).filter(f=>!f||(!f.buffer&&!f.failed));
   if(!pending.length&&(def.stream||Object.values(def.stems).every((/** @type {any} */s)=>files.has(s.url)))){startTrack(tr,fade);return;}
   music.preload(/** @type {string} */(name)).then(()=>{if(!tr.cancelled)startTrack(tr,fade);});
  },
  /** Change the layer set. The cross-fade starts on the next bar line of the current track.
   *  @param {string} state  @param {{immediate?:boolean,fadeMs?:number}} [opts]
   *  @returns {number} the context time the change starts, 0 when nothing is playing */
  state(state,opts={}){
   musicState=state;
   const tr=current;
   if(!tr||!tr.started||!ctx)return 0;
   try{
    const now=ctx.currentTime,at=opts.immediate?now:nextBar(tr,now);
    const tc=Math.max(.002,seconds(opts.fadeMs,60/tr.def.bpm*2)/3);
    for(const [stem,r] of tr.stems){
     r.level=audible(tr.def,state,stem)?r.base:0;
     r.gain.gain.cancelScheduledValues?.(at);r.gain.gain.setTargetAtTime(r.level,at,tc);
    }
    tr.state=state;tr.changeAt=at;
    return at;
   }catch{counters.error++;return 0;}
  },
  /** A one-shot over the music on the stingers bus. `quantize` waits for the next beat or bar of
   *  the current track; `duck` lowers the music under it (0 to leave it).
   *  @param {string} name  @param {{quantize?:'none'|'beat'|'bar',duck?:number,gain?:number,x?:number}} [opts] */
  stinger(name,opts={}){
   if(!ctx)return play(name,{category:'stinger'});
   let at=ctx.currentTime;
   const tr=current;
   if(tr?.started&&opts.quantize&&opts.quantize!=='none'){
    const step=60/tr.def.bpm*(opts.quantize==='bar'?tr.def.beatsPerBar:1);
    if(at>tr.t0)at=tr.t0+Math.ceil((at-tr.t0)/step-1e-6)*step;
   }
   const v=play(name,{category:'stinger',at,gain:opts.gain,x:opts.x});
   const amount=opts.duck??.5;
   if(v&&amount>0){
    const d=sounds.get(name),length=d?.duration??d?.buffer?.duration??1;
    duck(amount,60,Math.max(100,length*1000-300),500,at);
   }
   return v;
  },
  /** @param {{fadeMs?:number}} [opts] */
  stop(opts={}){music.set(null,opts);},
  /** Where the music is, for a HUD pulse or a test. */
  position(){
   const tr=current;
   if(!tr||!tr.started||!ctx)return {track:tr?.name??null,state:musicState,playing:false,bar:0,beat:0,nextBar:0};
   const beatLen=60/tr.def.bpm,elapsed=Math.max(0,ctx.currentTime-tr.t0),beats=Math.floor(elapsed/beatLen+1e-6);
   return {track:tr.name,state:musicState,playing:true,bar:Math.floor(beats/tr.def.beatsPerBar),beat:beats%tr.def.beatsPerBar,nextBar:nextBar(tr,ctx.currentTime)};
  },
 };

 // ---- lifecycle ----
 function streams(/** @type {boolean} */on){
  if(!current?.started)return;
  for(const r of current.stems.values())try{if(on)r.element?.play?.()?.catch?.(()=>{});else r.element?.pause?.();}catch{}
 }
 /** Call inside the first user gesture (and again on later gestures; it is cheap).
  *  @returns {Promise<boolean>} true when the context is running */
 async function unlock(){
  if(disposed||!ensure())return false;
  unlocked=true;applySession();
  try{
   // iOS Safari only opens the output once a buffer has been started inside a gesture.
   const src=ctx.createBufferSource();src.buffer=ctx.createBuffer(1,1,22050);src.connect(ctx.destination);src.start(0);
  }catch{}
  try{if(ctx.state!=='running'&&!doc?.hidden)await ctx.resume();}catch{}
  if(!doc?.hidden)streams(true);
  return ctx?.state==='running';
 }
 function onVisibility(){
  if(!ctx||disposed)return;
  try{
   if(doc.hidden){streams(false);if(ctx.state==='running')ctx.suspend()?.catch?.(()=>{});}
   else if(unlocked){
    // 'interrupted' (a phone call on iOS) is resumed the same way as 'suspended'.
    if(ctx.state!=='running')ctx.resume()?.catch?.(()=>{});
    streams(true);
   }
  }catch{}
 }
 try{doc?.addEventListener?.('visibilitychange',onVisibility);}catch{}
 function stats(){
  /** @type {Record<string,number>} */ const perCategory={};
  for(const k of Object.keys(cats))perCategory[k]=0;
  if(ctx)prune(ctx.currentTime);
  for(const v of voices)perCategory[v.category]=(perCategory[v.category]??0)+1;
  /** @type {Record<string,number>} */ const levels={};
  for(const b of BUSES)levels[b]=busLevel(b);
  /** @type {Record<string,number>} */ const stems={};
  if(current?.started)for(const [k,r] of current.stems)stems[k]=r.level;
  const failed=[...sounds.values()].filter(s=>s.state==='failed').map(s=>s.name);
  return {
   state:disposed?'closed':ctx?String(ctx.state):dead?'unavailable':'none',
   unlocked,hidden:Boolean(doc?.hidden),session,muted,master:masterLevel(),buses:levels,
   duck:ctx?duckAt(ctx.currentTime):1,
   voices:perCategory,voiceCount:voices.length,
   played:counters.played,stolen:counters.stolen,
   dropped:{missing:counters.missing,throttled:counters.throttled,limit:counters.limit,suspended:counters.suspended,muted:counters.muted,error:counters.error},
   missingNames:Object.fromEntries(missingNames),
   sounds:sounds.size,loading:[...sounds.values()].filter(s=>s.state==='loading').length,failed,
   music:{track:current?.name??null,state:musicState,playing:Boolean(current?.started),changeAt:current?.changeAt??0,stems},
  };
 }
 function dispose(){
  if(disposed)return;
  try{doc?.removeEventListener?.('visibilitychange',onVisibility);}catch{}
  try{stopAll();if(current)endTrack(current,0);}catch{}
  current=null;disposed=true;voices=[];ducks=[];sounds.clear();files.clear();tracks.clear();
  try{ctx?.close?.()?.catch?.(()=>{});}catch{}
  try{if(/** @type {any} */(globalThis)[AUDIO_KEY]===layer)delete /** @type {any} */(globalThis)[AUDIO_KEY];}catch{}
 }
 const layer={
  settings:setSettings,mute,trim,duck,
  load,define,ready,has,
  play,synth,tone,noise,click,drone,stopAll,
  music,unlock,stats,dispose,
  /** The context clock in seconds (0 before the context exists). */
  now:()=>ctx?.currentTime??0,
  /** The raw context, for a runtime that must connect a node of its own. Prefer the calls above. */
  context:()=>ensure(),
  /** The input node of a bus, same caveat. @param {string} bus */
  bus:bus=>ensure()?buses[bus]??null:null,
 };
 setSettings(options.settings);
 if(session==='unset')applySession();
 return layer;
}

/** The layer a runtime should use. A planet or race frame inside the flight page gets the host
 *  page's layer (`parent.__abyssAudio`), so music carries through a seam; opened on its own it
 *  creates one and publishes it for frames of its own.
 *  @param {LayerOptions&{window?:any}} [options]
 *  @returns {ReturnType<typeof createAudioLayer>} */
export function sharedAudioLayer(options={}){
 const scope=options.window??globalThis;
 try{
  // Reading a cross-origin parent throws; then this frame is on its own.
  const host=scope.parent;
  if(host&&host!==scope&&host[AUDIO_KEY]?.play)return host[AUDIO_KEY];
 }catch{}
 try{if(scope[AUDIO_KEY]?.play)return scope[AUDIO_KEY];}catch{}
 const layer=createAudioLayer(options);
 try{scope[AUDIO_KEY]=layer;}catch{}
 return layer;
}
