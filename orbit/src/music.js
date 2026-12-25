// Music and interface sound for the flight, the planet and the race, synthesised in code
// (directive V2.0, packages K-2 and K-3). No sound file, no network, no dependency, no import.
//
// The same file serves the three pages, byte for byte: SheeT src/music.js, Ondapulse
// orbit/src/music.js and quantum/src/music.js (the race is built by concatenation, so everything
// lives under the one name exported here). Edit one, copy it to the other two, run the tests.
//
// What is here:
//  - STATES: the score, as note data. One loop per state (hub, flight, boss, descent, ground,
//    ground boss, race, debrief won and lost), each with layers that an intensity raises.
//  - createMusic(): the engine. Two decks of voices made once, ahead of play; notes are automation
//    on those voices, scheduled on the audio clock a quarter of a second ahead; a change of state
//    cross-fades from one deck to the other on a bar line; nothing is created while it plays.
//  - STINGERS: short figures over the music (a boss staggered, a kill, a roll's reveal).
//  - UI_CUES, uiCue(), bindUi(): the interface sounds and which control makes which.
//  - readSettings(), mixLevels(), createStage(): the shared settings store and the rule that only
//    the page that has the picture plays music.
// Every motif is first-party and simple on purpose: triads, an arpeggio, a bass line.
// Clock: every time is the audio context's clock in seconds unless a name ends in Ms.

export const ABYSS_MUSIC=(()=>{
 const STEPS=16;                     // sixteenth notes in a bar of four beats
 const SETTINGS_KEY='abyss.settings.v1';
 const STAGE_KEY='__abyssMusic';
 const LAYERS=Object.freeze(['pad','bass','arp','lead','kick','snare','hat']);
 /** Voices each layer owns on a deck: the most notes of that layer that may sound together. */
 const POLY=Object.freeze({pad:4,bass:1,arp:2,lead:2,kick:1,snare:1,hat:1});
 /** Level of one voice of a layer at velocity 1, before the layer and deck gains. */
 const VOICE=Object.freeze({pad:.06,bass:.14,arp:.052,lead:.05,kick:.38,snare:.14,hat:.05});
 const clamp=(v,lo=0,hi=1)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):lo;
 /** @param {number} m MIDI note number @returns {number} Hz */
 const hz=m=>440*2**((m-69)/12);

 // ---------------------------------------------------------------- score: builders
 // An event is [step, midi, lengthInSteps, velocity]. Drums ignore the note.
 /** Held chords: one per `span` bars. */
 function pads(chords,span=1){
  const out=[];
  chords.forEach((c,i)=>c.forEach(n=>out.push([i*span*STEPS,n,span*STEPS,.8])));
  return out;
 }
 /** A line from a 16-character pattern per bar: a digit picks a chord tone (past the top of the
  *  chord it climbs an octave), a dot rests. `pattern` may be a list, one entry per bar in turn. */
 function line(chords,span,pattern,{up=0,len=1,vel=.8}={}){
  const out=[],bars=chords.length*span,list=Array.isArray(pattern)?pattern:[pattern];
  for(let b=0;b<bars;b++){
   const c=chords[Math.floor(b/span)],p=list[b%list.length];
   for(let s=0;s<STEPS;s++){
    const i=p.charCodeAt(s)-48;
    if(!(i>=0&&i<=9))continue;
    out.push([b*STEPS+s,c[i%c.length]+12*Math.floor(i/c.length)+up,len,vel]);
   }
  }
  return out;
 }
 /** Drum hits: x full, o soft, - long (an open hat), a dot rests. */
 function hits(pattern,bars){
  const out=[],list=Array.isArray(pattern)?pattern:[pattern];
  for(let b=0;b<bars;b++){
   const p=list[b%list.length];
   for(let s=0;s<STEPS;s++){
    const ch=p[s];
    if(ch==='x')out.push([b*STEPS+s,0,1,1]);
    else if(ch==='o')out.push([b*STEPS+s,0,1,.5]);
    else if(ch==='-')out.push([b*STEPS+s,0,2,.8]);
   }
  }
  return out;
 }
 /** Explicit notes [bar, step, midi, length, velocity?]. */
 const notes=list=>list.map(([bar,step,midi,len,vel=.8])=>[bar*STEPS+step,midi,len,vel]);

 /** @param {string} name @param {any} def */
 function state(name,def){
  const steps=def.bars*STEPS,grid={},layers={};
  for(const L of LAYERS){
   const events=(def.layers[L]||[]).slice().sort((a,b)=>a[0]-b[0]);
   layers[L]=Object.freeze(events.map(e=>Object.freeze(e)));
   const cells=Array.from({length:steps},()=>null);
   for(const e of events){if(e[0]>=0&&e[0]<steps)(cells[e[0]]||(cells[e[0]]=[])).push(e);}
   grid[L]=cells;
  }
  const levels=def.levels.map(row=>Object.freeze(Object.fromEntries(LAYERS.map(L=>[L,row[L]||0]))));
  return Object.freeze({name,bpm:def.bpm,bars:def.bars,steps,root:def.root,stepDur:60/def.bpm/4,
   voice:Object.freeze({pad:'sawtooth',padCut:900,padAttack:.35,padRelease:.5,bass:'triangle',bassCut:420,arp:'triangle',arpDecay:.09,lead:'triangle',...def.voice}),
   reverb:def.reverb??.3,delay:def.delay??.25,gain:def.gain??1,
   lift:Object.freeze(def.lift||levels.map(()=>0)),levels:Object.freeze(levels),layers:Object.freeze(layers),grid});
 }

 // ---------------------------------------------------------------- score: the states
 const HUB=[[50,57,60,64],[46,53,57,62],[43,53,58,62],[45,52,57,62]];
 const FLIGHT=[[45,52,57,60],[45,52,57,60],[41,53,57,60],[41,53,57,60],[48,52,55,64],[48,52,55,64],[43,50,55,62],[40,52,55,59]];
 const BOSS=[[40,47,52,55],[41,48,53,57],[43,50,55,59],[41,48,53,60]];
 const DESCENT=[[38,45,52,57],[38,45,53,57],[34,46,53,58],[36,48,55,64]];
 const GROUND=[[42,49,57,61],[42,49,57,61],[38,50,54,57],[38,50,54,57],[45,52,57,61],[45,52,57,61],[40,52,56,59],[37,49,52,56]];
 const KEEPER=[[36,48,51,55],[44,48,51,56],[41,48,53,56],[43,47,50,55]];
 const RACE=[[38,50,53,57],[38,50,53,57],[36,48,52,55],[36,48,52,55],[34,46,50,53],[34,46,50,53],[36,48,52,55],[33,45,49,52]];
 const WON=[[48,55,60,64],[47,55,59,62],[45,52,55,60],[41,53,57,60]];
 const LOST=[[45,52,57,60],[41,52,57,60],[38,50,53,57],[40,52,56,59]];

 const STATES=Object.freeze({
  // The station: slow, open, no drums.
  hub:state('hub',{bpm:72,bars:8,root:50,reverb:.5,delay:.35,gain:1.5,
   voice:{padCut:760,padAttack:.7,padRelease:.9,bass:'sine',bassCut:300,arp:'sine',arpDecay:.22},
   layers:{pad:pads(HUB,2),bass:line(HUB,2,'0...............',{up:0,len:14,vel:.7}),
    arp:line(HUB,2,['0.....2.....1...','....3.....2.....'],{up:12,vel:.7})},
   levels:[{pad:.9,bass:.5,arp:.55}]}),
  // Flight: a pulse while the field is quiet, bass and drums when the fight is on.
  flight:state('flight',{bpm:112,bars:8,root:57,
   voice:{padCut:1000,arp:'square',arpDecay:.07,bassCut:480},
   layers:{pad:pads(FLIGHT),bass:line(FLIGHT,1,'0..0..0.0..0..0.',{up:-12,len:2,vel:.9}),
    arp:line(FLIGHT,1,'0.2.1.2.3.2.1.2.',{up:12,vel:.6}),
    lead:notes([[0,0,76,6],[0,8,74,4],[0,12,72,4],[2,0,72,6],[2,8,69,8],[4,0,76,6],[4,8,79,4],[4,12,76,4],[6,0,74,8],[7,0,71,12]]),
    kick:hits('x...x...x...x...',8),snare:hits('....x.......x...',8),hat:hits(['..x...x...x...x.','..x...x...x..ox.'],8)},
   levels:[{pad:1.3,arp:.7,hat:.3},{pad:.7,arp:.55,bass:.85,kick:.9,snare:.6,hat:.4,lead:.4}]}),
  // A guardian or a boss: faster, darker, the bass in sixteenths. Intensity 1 is its rage.
  flightBoss:state('flightBoss',{bpm:132,bars:4,root:52,reverb:.22,
   voice:{pad:'sawtooth',padCut:1300,padAttack:.12,bass:'sawtooth',bassCut:520,arp:'square',arpDecay:.05,lead:'sawtooth'},
   layers:{pad:pads(BOSS),bass:line(BOSS,1,'0.00.0.00.00.0.0',{up:-12,len:1,vel:.9}),
    arp:line(BOSS,1,'0231023102310231',{up:12,vel:.55}),
    lead:notes([[0,0,71,12],[1,0,72,12],[2,0,74,8],[2,8,76,8],[3,0,72,10],[3,12,71,4]]),
    kick:hits('x...x...x...x.x.',4),snare:hits(['....x.......x...','....x.......x..o'],4),hat:hits('x.x.x.x.x.x.x.x.',4)},
   levels:[{pad:.6,bass:.9,kick:1,snare:.7,hat:.35,arp:.3},{pad:.6,bass:1,kick:1,snare:.8,hat:.5,arp:.5,lead:.5}]}),
  // The descent film: a swell and a low drum on each bar.
  descent:state('descent',{bpm:60,bars:4,root:50,reverb:.6,delay:.4,gain:1.4,
   voice:{padCut:700,padAttack:1.1,padRelease:1.2,bass:'sine',bassCut:260,arp:'sine',arpDecay:.3},
   layers:{pad:pads(DESCENT),bass:line(DESCENT,1,'0...............',{up:0,len:15,vel:.8}),
    arp:line(DESCENT,1,'....0.......2...',{up:24,vel:.6}),kick:hits('x...............',4)},
   levels:[{pad:1,bass:.6,arp:.45,kick:.45}]}),
  // On the ground: sparse while walking, a beat when hostiles are up.
  ground:state('ground',{bpm:100,bars:8,root:54,
   voice:{padCut:850,padAttack:.5,arp:'triangle',arpDecay:.12,bass:'triangle',bassCut:400},
   layers:{pad:pads(GROUND),bass:line(GROUND,1,'0...0.0...0.0...',{up:0,len:2,vel:.9}),
    arp:line(GROUND,1,['0.....2...1.....','..3.....2.....1.'],{up:12,vel:.65}),
    lead:notes([[0,0,73,8],[1,0,69,8],[2,0,74,8],[3,0,69,8],[4,0,73,8],[5,0,76,8],[6,0,71,8],[7,0,68,12]]),
    kick:hits('x.....x...x.....',8),snare:hits('....x.......x...',8),hat:hits('o.o.o.o.o.o.o.o.',8)},
   levels:[{pad:1.4,arp:.8},{pad:.75,arp:.55,bass:.85,kick:.85,snare:.55,hat:.45},{pad:.7,arp:.6,bass:.9,kick:.9,snare:.6,hat:.5,lead:.4}]}),
  // The Keeper: three levels, one for each of its phases.
  groundBoss:state('groundBoss',{bpm:124,bars:4,root:48,reverb:.22,
   voice:{pad:'sawtooth',padCut:1150,padAttack:.15,bass:'sawtooth',bassCut:480,arp:'square',arpDecay:.05,lead:'square'},
   layers:{pad:pads(KEEPER),bass:line(KEEPER,1,'0.0.0.0.0.0.0.0.',{up:-12,len:1,vel:.9}),
    arp:line(KEEPER,1,'0.12.0.12.0.1.2.',{up:12,vel:.55}),
    lead:notes([[0,0,67,8],[0,8,72,8],[1,0,68,12],[2,0,72,8],[2,8,65,8],[3,0,67,8],[3,8,71,8]]),
    kick:hits('x...x...x...x...',4),snare:hits('....x.......x...',4),hat:hits('..x...x...x...x.',4)},
   levels:[{pad:.7,bass:.85,kick:.9,hat:.3},{pad:.65,bass:.9,kick:1,snare:.7,hat:.4,arp:.45},{pad:.6,bass:1,kick:1,snare:.8,hat:.5,arp:.55,lead:.5}]}),
  // The wormhole race: fast, four on the floor. Intensity 1 is the final stretch: a tone up, a lead.
  race:state('race',{bpm:150,bars:8,root:50,reverb:.2,delay:.3,
   voice:{pad:'sawtooth',padCut:1200,padAttack:.1,bass:'sawtooth',bassCut:560,arp:'square',arpDecay:.045,lead:'sawtooth'},
   layers:{pad:pads(RACE),bass:line(RACE,1,'..0...0...0...0.',{up:0,len:2,vel:.95}),
    arp:line(RACE,1,'0123210301232103',{up:12,vel:.5}),
    lead:notes([[0,0,74,12],[1,0,77,12],[2,0,76,12],[3,0,72,12],[4,0,74,12],[5,0,77,8],[5,8,74,8],[6,0,76,12],[7,0,73,14]]),
    kick:hits('x...x...x...x...',8),snare:hits('....x.......x...',8),hat:hits(['x.x.x.x.x.x.x.x.','x.x.x.x.x.x.x.-.'],8)},
   lift:[0,2],
   levels:[{pad:.5,arp:.45,bass:.9,kick:1,snare:.6,hat:.4},{pad:.55,arp:.6,bass:1,kick:1,snare:.7,hat:.55,lead:.5}]}),
  // The debrief after a flight that came home.
  debriefWin:state('debriefWin',{bpm:84,bars:4,root:60,reverb:.45,delay:.35,gain:1.4,
   voice:{padCut:1100,padAttack:.4,arp:'triangle',arpDecay:.16,bass:'sine',bassCut:320},
   layers:{pad:pads(WON),bass:line(WON,1,'0...............',{up:0,len:14,vel:.7}),
    arp:line(WON,1,'0.1.2.3.2.1.2.3.',{up:12,vel:.6}),kick:hits('x.......o.......',4)},
   levels:[{pad:.8,bass:.55,arp:.5,kick:.3}]}),
  // And after one that did not.
  debriefLoss:state('debriefLoss',{bpm:66,bars:4,root:57,reverb:.55,delay:.4,gain:1.5,
   voice:{padCut:560,padAttack:.9,padRelease:1.1,arp:'sine',arpDecay:.3,bass:'sine',bassCut:240},
   layers:{pad:pads(LOST),bass:line(LOST,1,'0...............',{up:-12,len:14,vel:.7}),
    arp:line(LOST,1,'0.......2.......',{up:12,vel:.55})},
   levels:[{pad:.9,bass:.5,arp:.35}]}),
 });

 /** Short figures over the music. A note is [seconds, semitonesFromTheStateRoot, seconds, velocity]. */
 const STINGERS=Object.freeze({
  bossEnter:{type:'sawtooth',duck:.45,notes:[[0,-12,.5,.8],[0,-6,.5,.55],[.5,-13,1,.8],[.5,-7,1,.55]],noise:[1.4,200,2400,.05]},
  stagger:{type:'square',duck:.2,notes:[[0,12,.09,.5],[.08,19,.09,.5],[.16,24,.3,.6]]},
  kill:{type:'triangle',duck:.5,notes:[[0,0,1.6,.9],[0,7,1.6,.7],[.12,12,1.5,.7],[.24,16,1.4,.7]],noise:[1.2,5000,120,.07]},
  phase:{type:'sawtooth',duck:.4,notes:[[0,-12,.6,.8],[0,-5,.6,.6],[.3,1,.8,.7]],noise:[.8,300,3000,.04]},
  levelup:{type:'triangle',duck:.2,notes:[[0,0,.12,.7],[.1,4,.12,.7],[.2,7,.12,.7],[.3,12,.6,.8]]},
  extract:{type:'triangle',duck:.3,notes:[[0,0,.3,.7],[.15,7,.3,.7],[.3,12,.3,.7],[.45,19,.9,.8]]},
  fail:{type:'sawtooth',duck:.4,notes:[[0,12,.35,.5],[.3,8,.35,.5],[.6,3,.35,.5],[.9,0,1.3,.6]]},
  final:{type:'square',duck:.15,notes:[[0,12,.1,.5],[.12,12,.1,.5],[.24,19,.45,.6]]},
  roll1:{type:'sine',duck:.1,notes:[[0,12,.12,.6],[.1,16,.12,.6],[.2,19,.4,.7]]},
  roll2:{type:'sine',duck:.15,notes:[[0,12,.12,.6],[.1,16,.12,.6],[.2,19,.12,.6],[.3,24,.5,.7]]},
  roll3:{type:'triangle',duck:.2,notes:[[0,12,.12,.6],[.1,16,.12,.6],[.2,19,.12,.6],[.3,24,.12,.6],[.4,28,.7,.8]]},
  roll4:{type:'triangle',duck:.3,notes:[[0,12,.12,.6],[.1,16,.12,.6],[.2,19,.12,.6],[.3,24,.12,.6],[.4,28,.12,.6],[.5,31,.9,.8]],noise:[.9,800,7000,.035]},
  roll5:{type:'triangle',duck:.4,notes:[[0,12,.12,.7],[.1,16,.12,.7],[.2,19,.12,.7],[.3,24,.12,.7],[.4,28,.12,.7],[.5,31,.12,.7],[.6,36,1.3,.9],[.6,28,1.3,.6]],noise:[1.3,600,9000,.05]},
 });

 /** What is wrong with a state's data: an empty list when nothing is. */
 function validate(st){
  const bad=[];
  if(!(st.bpm>=40&&st.bpm<=200))bad.push('bpm');
  if(!(Number.isInteger(st.bars)&&st.bars>0&&st.steps===st.bars*STEPS))bad.push('bars');
  if(!st.levels.length||st.lift.length!==st.levels.length)bad.push('levels');
  let any=false;
  for(const L of LAYERS){
   const ends=[];
   for(const [step,midi,len,vel] of st.layers[L]){
    any=true;
    if(!Number.isInteger(step)||step<0||step>=st.steps)bad.push(L+' step '+step);
    if(!(len>0)||step+len>st.steps)bad.push(L+' length at '+step);
    if(!(vel>0&&vel<=1))bad.push(L+' velocity at '+step);
    if(L!=='kick'&&L!=='snare'&&L!=='hat'&&!(midi>=24&&midi<=100))bad.push(L+' note '+midi);
    // More notes at once than the layer has voices would cut one off.
    while(ends.length&&ends[0]<=step)ends.shift();
    ends.push(step+len);ends.sort((a,b)=>a-b);
    if(ends.length>POLY[L])bad.push(L+' polyphony at '+step);
   }
   // A layer that is never heard, or one that is turned up with nothing in it, is a mistake.
   const heard=st.levels.some(row=>row[L]>0);
   if(heard&&!st.layers[L].length)bad.push(L+' has a level and no notes');
  }
  if(!any)bad.push('empty');
  return bad;
 }

 // ---------------------------------------------------------------- scheduler maths (pure)
 /** How many steps the scheduler drops and how many it writes now. `next` is the time of the
  *  first step not yet written; steps more than `late` behind the clock (a stalled timer, a tab
  *  that slept) are dropped, never played in a burst, and the grid is kept.
  *  @returns {{skip:number,count:number}} */
 function plan(next,now,ahead,stepDur,max=64,late=.05){
  let skip=0;
  if(next<now-late){skip=Math.ceil((now-next)/stepDur-1e-9);next+=skip*stepDur;}
  const count=next<now+ahead?Math.min(max,Math.floor((now+ahead-next)/stepDur-1e-9)+1):0;
  return {skip,count};
 }
 /** The first bar line at or after step `step`. */
 const nextBar=step=>Math.ceil(step/STEPS)*STEPS;
 /** The time of the next step boundary at or after `now`, for a figure that lands on the grid. */
 function onGrid(t0,stepDur,now){
  return now<=t0?t0:t0+Math.ceil((now-t0)/stepDur-1e-9)*stepDur;
 }
 /** Length of the cross-fade from a state: half of one of its bars, within limits. */
 const fadeFor=st=>clamp(st.stepDur*STEPS/2,.4,1.5);

 // ---------------------------------------------------------------- settings
 /** The levels the flight's settings sheet stores (SheeT src/settings.js). A page that cannot
  *  read the store, or finds nothing there, gets the defaults.
  *  @param {{getItem:(k:string)=>string|null}|null|undefined} storage */
 function readSettings(storage){
  const out={sound:true,volume:.8,music:.7,effects:1};
  try{
   const raw=JSON.parse(storage?.getItem(SETTINGS_KEY)||'null');
   if(raw&&typeof raw==='object'){
    out.sound=raw.sound!==false;
    for(const k of ['volume','music','effects'])if(typeof raw[k]==='number'&&Number.isFinite(raw[k]))out[k]=clamp(raw[k]);
   }
  }catch{}
  return out;
 }
 /** Settings to gains. Linear, as the sliders have always been: master is the Volume (0 when
  *  Sound is off or the page is muted); Music and Effects sit under it.
  *  @param {{sound?:boolean,volume?:number,music?:number,effects?:number}} s @param {boolean} [muted] */
 function mixLevels(s,muted=false){
  const on=s?.sound!==false&&!muted;
  return {master:on?clamp(s?.volume??.8):0,music:clamp(s?.music??.7),effects:clamp(s?.effects??1)};
 }

 // ---------------------------------------------------------------- the engine
 function prng(seed){
  let a=seed>>>0;
  return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
 }
 const INERT=Object.freeze({ok:false,set:()=>false,intensity(){},start(){},stop(){},level(){},stinger:()=>false,advance(){},dispose(){},probe:()=>null,
  stats:()=>({ok:false,state:null,target:null,intensity:0,playing:false,bar:0,step:0,nodes:0,connected:0,swaps:0,stingers:{},sched:{ticks:0,ms:0,maxMs:0,steps:0,skipped:0,seconds:0,msPerSecond:0}})});

 /** The score engine. `context` is an AudioContext or an OfflineAudioContext; `destination` is
  *  where the music goes (a bus of the page's mixer). With `manual`, no timer runs and the caller
  *  drives `advance(time)` itself (an offline render, a test).
  *  @param {{context:any,destination?:any,manual?:boolean,ahead?:number,periodMs?:number,clock?:()=>number,setInterval?:any,clearInterval?:any}} opts */
 function createMusic(opts){
  const ctx=opts?.context;
  if(!ctx||['createGain','createOscillator','createBiquadFilter','createBuffer','createBufferSource'].some(k=>typeof ctx[k]!=='function'))return INERT;
  const dest=opts.destination||ctx.destination,manual=!!opts.manual;
  const ahead=opts.ahead??.25,periodMs=opts.periodMs??60;
  const clock=opts.clock||(()=>globalThis.performance?.now?.()??0);
  const every=opts.setInterval||globalThis.setInterval?.bind(globalThis),cancel=opts.clearInterval||globalThis.clearInterval?.bind(globalThis);
  let nodes=0,disposed=false;
  const sources=[];
  const mk=n=>{nodes++;return n;};
  const gain=v=>{const g=mk(ctx.createGain());g.gain.value=v;return g;};
  const filter=(type,freq,q=.7)=>{const f=mk(ctx.createBiquadFilter());f.type=type;f.frequency.value=freq;f.Q.value=q;return f;};
  const osc=type=>{const o=mk(ctx.createOscillator());o.type=type;o.start(0);sources.push(o);return o;};
  const rnd=prng(20261225);
  const noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  {const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rnd()*2-1;}
  const noise=()=>{const s=mk(ctx.createBufferSource());s.buffer=noiseBuffer;s.loop=true;s.start(0);sources.push(s);return s;};

  // ---- bus: decks -> duck -> out -> destination; a shared reverb and a shared delay ----
  const out=gain(0);out.connect(dest);
  const duck=gain(1);duck.connect(out);
  const verbIn=gain(1),delayIn=gain(1);
  if(typeof ctx.createConvolver==='function'){
   const verb=mk(ctx.createConvolver()),length=Math.floor(ctx.sampleRate*1.5),impulse=ctx.createBuffer(2,length,ctx.sampleRate);
   for(let c=0;c<2;c++){const d=impulse.getChannelData(c);for(let i=0;i<length;i++)d[i]=(rnd()*2-1)*(1-i/length)**3;}
   verb.buffer=impulse;
   const verbOut=gain(.55);verbIn.connect(verb);verb.connect(verbOut);verbOut.connect(duck);
  }
  if(typeof ctx.createDelay==='function'){
   const delay=mk(ctx.createDelay(1)),damp=filter('lowpass',2400),feedback=gain(.32),delayOut=gain(.5);
   delay.delayTime.value=.33;
   delayIn.connect(delay);delay.connect(damp);damp.connect(feedback);feedback.connect(delay);damp.connect(delayOut);delayOut.connect(duck);
  }

  // ---- a deck: every voice a state can use, made once and left running ----
  function makeDeck(id){
   const d={id,out:gain(0),verb:gain(.3),echo:gain(.25),layer:{},voices:{},rr:{},padFilter:filter('lowpass',900),bassFilter:filter('lowpass',420,1.2),
    connected:false,state:/** @type {any} */(null),intensity:0,transpose:0,t0:0,step:0,next:0,stepDur:.125,idleAt:0,tail:0};
   for(const L of LAYERS){d.layer[L]=gain(0);d.layer[L].connect(d.out);d.voices[L]=[];d.rr[L]=0;}
   d.out.connect(d.verb);d.layer.arp.connect(d.echo);d.layer.lead.connect(d.echo);
   d.padFilter.connect(d.layer.pad);d.bassFilter.connect(d.layer.bass);
   const voice=(L,type,to,detune=0)=>{const o=osc(type),g=gain(0);if(detune)o.detune.value=detune;o.connect(g);g.connect(to);d.voices[L].push({osc:o,g});};
   for(let i=0;i<POLY.pad;i++)voice('pad','sawtooth',d.padFilter,i%2?7:-7);
   voice('bass','triangle',d.bassFilter);
   for(let i=0;i<POLY.arp;i++)voice('arp','triangle',d.layer.arp);
   for(let i=0;i<POLY.lead;i++)voice('lead','triangle',d.layer.lead,i?5:0);
   voice('kick','sine',d.layer.kick);
   const src=noise(),snare=filter('bandpass',1900,.8),hat=filter('highpass',7500),sg=gain(0),hg=gain(0);
   src.connect(snare);snare.connect(sg);sg.connect(d.layer.snare);d.voices.snare.push({g:sg});
   src.connect(hat);hat.connect(hg);hg.connect(d.layer.hat);d.voices.hat.push({g:hg});
   return d;
  }
  const decks=[makeDeck(0),makeDeck(1)];
  // A deck that is not heard is taken off the bus, so its voices are not mixed.
  function park(d){if(!d.connected)return;d.connected=false;try{d.out.disconnect(duck);d.verb.disconnect(verbIn);d.echo.disconnect(delayIn);}catch{}}
  function unpark(d){if(d.connected)return;d.connected=true;d.out.connect(duck);d.verb.connect(verbIn);d.echo.connect(delayIn);}

  // ---- stinger voices ----
  const sting=gain(.9);sting.connect(out);
  const stingVerb=gain(.4);sting.connect(stingVerb);stingVerb.connect(verbIn);
  const stingVoices=[0,1,2,3].map(()=>{const o=osc('triangle'),g=gain(0);o.connect(g);g.connect(sting);return {osc:o,g};});
  const stingNoise=noise(),stingFilter=filter('bandpass',1000,.9),stingNoiseGain=gain(0);
  stingNoise.connect(stingFilter);stingFilter.connect(stingNoiseGain);stingNoiseGain.connect(sting);
  let stingAt=0;

  let playing=false,level=1,timer=null,swaps=0;
  /** @type {Record<string,number>} */ const stung={};
  /** @type {any} */ let live=null;
  let target={name:'hub',intensity:0,transpose:0},dirty=false,immediate=false;
  const sched={ticks:0,ms:0,maxMs:0,steps:0,skipped:0,since:-1,seconds:0};

  function configure(d,st){
   d.state=st;
   for(const v of d.voices.pad)v.osc.type=st.voice.pad;
   d.voices.bass[0].osc.type=st.voice.bass;
   for(const v of d.voices.arp)v.osc.type=st.voice.arp;
   for(const v of d.voices.lead)v.osc.type=st.voice.lead;
   d.padFilter.frequency.value=st.voice.padCut;d.bassFilter.frequency.value=st.voice.bassCut;
   d.verb.gain.value=st.reverb;d.echo.gain.value=st.delay;
  }
  /** Start the target state on an idle deck at time `t`, rising over `fade` seconds. */
  function begin(d,t,fade){
   const st=STATES[target.name];
   // Releases written for the deck's last use must not reach into this one.
   for(const L of LAYERS)for(const v of d.voices[L])v.g.gain.cancelScheduledValues(t);
   configure(d,st);
   d.intensity=Math.min(target.intensity,st.levels.length-1);d.transpose=target.transpose;
   for(const L of LAYERS){d.layer[L].gain.cancelScheduledValues(0);d.layer[L].gain.value=st.levels[d.intensity][L]*st.gain;}
   d.out.gain.cancelScheduledValues(0);d.out.gain.value=0;
   d.out.gain.setValueAtTime(0,t);d.out.gain.linearRampToValueAtTime(1,t+fade);
   d.t0=t;d.step=0;d.next=t;d.stepDur=st.stepDur;d.idleAt=Infinity;d.tail=0;
   unpark(d);live=d;dirty=false;immediate=false;swaps++;
  }
  function settle(d,t){
   const st=d.state,want=Math.min(target.intensity,st.levels.length-1);
   if(want===d.intensity)return;
   d.intensity=want;
   for(const L of LAYERS)d.layer[L].gain.setTargetAtTime(st.levels[want][L]*st.gain,t,.3);
  }
  function write(d,s,t){
   const st=d.state,g=st.grid,v=st.voice,dur=d.stepDur,up=d.transpose+st.lift[d.intensity];
   let cell=g.pad[s];
   if(cell)for(const e of cell){
    const n=d.voices.pad[d.rr.pad++%POLY.pad];
    n.osc.frequency.setTargetAtTime(hz(e[1]+up),t,.02);
    n.g.gain.setTargetAtTime(VOICE.pad*e[3],t,v.padAttack/3);n.g.gain.setTargetAtTime(0,t+e[2]*dur-.005,v.padRelease/3);
   }
   cell=g.bass[s];
   if(cell)for(const e of cell){
    const n=d.voices.bass[0];
    n.osc.frequency.setTargetAtTime(hz(e[1]+up),t,.006);
    n.g.gain.setTargetAtTime(VOICE.bass*e[3],t,.006);n.g.gain.setTargetAtTime(0,t+e[2]*dur*.85,.035);
   }
   cell=g.arp[s];
   if(cell)for(const e of cell){
    const n=d.voices.arp[d.rr.arp++%POLY.arp];
    n.osc.frequency.setValueAtTime(hz(e[1]+up),t);
    n.g.gain.setTargetAtTime(VOICE.arp*e[3],t,.004);n.g.gain.setTargetAtTime(0,t+.02,v.arpDecay);
   }
   cell=g.lead[s];
   if(cell)for(const e of cell){
    const n=d.voices.lead[d.rr.lead++%POLY.lead];
    n.osc.frequency.setTargetAtTime(hz(e[1]+up),t,.012);
    n.g.gain.setTargetAtTime(VOICE.lead*e[3],t,.02);n.g.gain.setTargetAtTime(0,t+e[2]*dur*.9,.09);
   }
   cell=g.kick[s];
   if(cell){
    const n=d.voices.kick[0],e=cell[0];
    n.osc.frequency.setValueAtTime(150,t);n.osc.frequency.exponentialRampToValueAtTime(46,t+Math.min(.11,dur*.9));
    n.g.gain.setTargetAtTime(VOICE.kick*e[3],t,.002);n.g.gain.setTargetAtTime(0,t+.04,.06);
   }
   cell=g.snare[s];
   if(cell){const n=d.voices.snare[0],e=cell[0];n.g.gain.setTargetAtTime(VOICE.snare*e[3],t,.001);n.g.gain.setTargetAtTime(0,t+.025,.045);}
   cell=g.hat[s];
   if(cell){const n=d.voices.hat[0],e=cell[0];n.g.gain.setTargetAtTime(VOICE.hat*e[3],t,.001);n.g.gain.setTargetAtTime(0,t+.008*e[2],e[2]>1?.07:.018);}
  }
  /** One pass of the scheduler at clock time `now`. */
  function run(now){
   const began=clock();
   for(const d of decks)if(d!==live&&d.connected&&d.idleAt<=now)park(d);
   if(playing){
    if(!live){
     const free=decks.find(d=>d.idleAt<=now);
     if(free)begin(free,now+.05,.5);
    }
    if(live){
     const p=plan(live.next,now,ahead,live.stepDur);
     if(p.skip){live.step+=p.skip;live.next+=p.skip*live.stepDur;sched.skipped+=p.skip;}
     let guard=0;
     while(live.next<now+ahead&&guard++<64){
      const d=live,t=d.next;
      if(dirty&&(immediate||d.step%STEPS===0)){
       if(target.name!==d.state.name||target.transpose!==d.transpose){
        const other=decks[1-d.id];
        // The other deck must have finished its own fade before it can take the next state.
        if(other.idleAt<=now){
         const fade=immediate?.4:fadeFor(d.state);
         // The old state leaves more slowly than the new one arrives, so the join has no hollow.
         // It goes on playing under its fade (`tail`), or only its held notes would be left.
         d.out.gain.setValueAtTime(1,t);d.out.gain.linearRampToValueAtTime(0,t+fade*1.5);d.idleAt=t+fade*1.5+.05;d.tail=t+fade*1.5;
         begin(other,t,fade);
         continue;
        }
       }else{settle(d,t);dirty=false;immediate=false;}
      }
      write(d,d.step%d.state.steps,t);
      d.step++;d.next=d.t0+d.step*d.stepDur;sched.steps++;
     }
     const old=decks[1-live.id];
     if(old.tail>old.next){
      let guard=0;
      while(old.next<now+ahead&&old.next<old.tail&&guard++<64){
       write(old,old.step%old.state.steps,old.next);
       old.step++;old.next=old.t0+old.step*old.stepDur;sched.steps++;
      }
     }
    }
   }
   const cost=clock()-began;
   sched.ticks++;sched.ms+=cost;if(cost>sched.maxMs)sched.maxMs=cost;
   if(!manual&&!playing&&decks.every(d=>!d.connected))halt();
  }
  function tick(){if(!disposed)try{run(ctx.currentTime);}catch{}}
  function go(){
   if(manual||timer!==null||!every)return;
   sched.since=clock();timer=every(tick,periodMs);
  }
  function halt(){
   if(timer===null)return;
   cancel?.(timer);timer=null;
   if(sched.since>=0){sched.seconds+=(clock()-sched.since)/1000;sched.since=-1;}
  }

  const api={
   ok:true,
   /** Ask for a state. It takes over on the next bar line (at once with `immediate`, or when
    *  nothing is playing). The same state with another intensity raises or drops its layers.
    *  @param {string} name @param {{intensity?:number,transpose?:number,immediate?:boolean}} [o] */
   set(name,o={}){
    if(disposed||!STATES[name])return false;
    const same=name===target.name;
    const next={name,intensity:Math.max(0,Math.floor(o.intensity??(same?target.intensity:0))),transpose:Math.round(o.transpose??(same?target.transpose:0))};
    if(next.name!==target.name||next.intensity!==target.intensity||next.transpose!==target.transpose){target=next;dirty=true;}
    if(o.immediate&&dirty)immediate=true;
    return true;
   },
   /** @param {number} n */
   intensity(n){api.set(target.name,{intensity:n});},
   /** Begin, or begin again after `stop`. Call it only once the context may run. */
   start(){
    if(disposed||playing)return;
    playing=true;
    const now=ctx.currentTime;
    out.gain.setTargetAtTime(level,now,.08);
    go();
   },
   /** Fade out and stop writing notes. @param {number} [fadeMs] */
   stop(fadeMs=400){
    if(disposed||!playing)return;
    playing=false;
    const now=ctx.currentTime,fade=Math.max(.02,fadeMs/1000);
    out.gain.setTargetAtTime(0,now,fade/3);
    if(live){
     const p=live.out.gain;
     if(typeof p.cancelAndHoldAtTime==='function')p.cancelAndHoldAtTime(now);else p.cancelScheduledValues(now);
     p.setTargetAtTime(0,now,fade/3);
     live.idleAt=now+fade*2.5+.1;live=null;dirty=true;
    }
   },
   /** The engine's own output level (the page's Music setting belongs on the bus it feeds).
    *  @param {number} v @param {number} [ms] */
   level(v,ms=120){
    level=clamp(v,0,2);
    if(playing&&!disposed)out.gain.setTargetAtTime(level,ctx.currentTime,Math.max(.005,ms/3000));
   },
   /** A short figure over the music, in the key of the state that is playing, on the next
    *  sixteenth. Returns false when nothing was played.
    *  @param {string} name @param {{gain?:number,force?:boolean,at?:number}} [o] */
   stinger(name,o={}){
    const def=STINGERS[name];
    if(disposed||!def||(!playing&&!o.force))return false;
    const now=o.at??ctx.currentTime;
    // One figure at a time: a second inside the first would fight it for the four voices.
    if(now<stingAt)return false;
    const st=live?.state||STATES[target.name],root=st.root+(live?live.transpose+st.lift[live.intensity]:target.transpose);
    const t0=live?onGrid(live.t0,live.stepDur,now+.02):now+.02,g=clamp(o.gain??1,0,2);
    let end=t0,i=0;
    for(const [at,semi,dur,vel] of def.notes){
     const v=stingVoices[i++%stingVoices.length],t=t0+at;
     v.osc.type=def.type;
     v.osc.frequency.setValueAtTime(hz(root+semi),t);
     v.g.gain.setTargetAtTime(.09*vel*g,t,.006);v.g.gain.setTargetAtTime(0,t+dur*.6,dur*.2);
     end=Math.max(end,t+dur);
    }
    if(def.noise){
     const [dur,from,to,lvl]=def.noise;
     stingFilter.frequency.setValueAtTime(from,t0);stingFilter.frequency.exponentialRampToValueAtTime(to,t0+dur);
     stingNoiseGain.gain.setTargetAtTime(lvl*g,t0,.02);stingNoiseGain.gain.setTargetAtTime(0,t0+dur*.5,dur*.2);
    }
    if(def.duck>0){duck.gain.setTargetAtTime(1-def.duck,t0,.03);duck.gain.setTargetAtTime(1,end-.1,.25);}
    stingAt=end;stung[name]=(stung[name]||0)+1;
    return true;
   },
   /** With `manual`: write everything due at clock time `now`. */
   advance(now){if(!disposed)run(now);},
   /** Peak and RMS of the music's output right now, for a test (an analyser made on first use). */
   probe(){
    if(disposed||typeof ctx.createAnalyser!=='function')return null;
    if(!api._tap){const a=mk(ctx.createAnalyser());a.fftSize=2048;out.connect(a);api._tap=a;api._data=new Float32Array(a.fftSize);}
    const d=api._data;api._tap.getFloatTimeDomainData(d);
    let peak=0,sum=0;
    for(let i=0;i<d.length;i++){const v=Math.abs(d[i]);if(v>peak)peak=v;sum+=v*v;}
    return {peak,rms:Math.sqrt(sum/d.length)};
   },
   stats(){
    const seconds=sched.seconds+(sched.since>=0?(clock()-sched.since)/1000:0);
    return {ok:true,state:live?.state.name??null,target:target.name,intensity:live?live.intensity:target.intensity,playing,
     bar:live?Math.floor(live.step/STEPS):0,step:live?live.step:0,nodes,connected:decks.filter(d=>d.connected).length,swaps,stingers:{...stung},
     sched:{ticks:sched.ticks,ms:sched.ms,maxMs:sched.maxMs,steps:sched.steps,skipped:sched.skipped,seconds,msPerSecond:seconds>0?sched.ms/seconds:0}};
   },
   dispose(){
    if(disposed)return;
    disposed=true;halt();
    for(const s of sources)try{s.stop();s.disconnect();}catch{}
    try{out.disconnect();}catch{}
   },
   /** @type {any} */ _tap:null,/** @type {any} */ _data:null,
  };
  return api;
 }

 /** For a test: peak and RMS of what leaves `node` at this moment (an analyser made on first use).
  *  @param {any} context @param {any} node @returns {()=>{peak:number,rms:number}|null} */
 function createTap(context,node){
  /** @type {any} */ let tap=null;
  /** @type {any} */ let data=null;
  return ()=>{
   try{
    if(!tap){tap=context.createAnalyser();tap.fftSize=2048;node.connect(tap);data=new Float32Array(tap.fftSize);}
    tap.getFloatTimeDomainData(data);
    let peak=0,sum=0;
    for(let i=0;i<data.length;i++){const v=Math.abs(data[i]);if(v>peak)peak=v;sum+=v*v;}
    return {peak,rms:Math.sqrt(sum/data.length)};
   }catch{return null;}
  };
 }

 // ---------------------------------------------------------------- who has the picture
 /** One page's say over its music. The page that has the picture plays; a frame that takes the
  *  picture calls `take()` once its own music may sound, which stops the page above it, and
  *  `give()` when it lets go. The page above calls `clear()` when its frame is gone. The calls go
  *  through a property of the window (`__abyssMusic`), same-origin only; nothing is posted.
  *  @param {any} win @param {{start:()=>void,stop:(ms?:number)=>void,stats?:()=>any,probe?:()=>any}} music @param {{id?:string}} [o] */
 function createStage(win,music,o={}){
  const id=o.id||'frame',holds=new Set();
  let want=false,able=false,took=false,sounding=false;
  const host=()=>{try{const p=win.parent;return p&&p!==win&&p[STAGE_KEY]?.hold?p[STAGE_KEY]:null;}catch{return null;}};
  function apply(ms){
   const on=want&&able&&holds.size===0;
   if(on===sounding)return;
   sounding=on;
   if(on)music.start();else music.stop(ms);
  }
  const stage={
   /** Called by a frame of this page. @param {string} who */
   hold(who){holds.add(String(who));apply(300);},
   /** @param {string} who */
   release(who){holds.delete(String(who));apply();},
   /** Called by the page above when it takes the picture back. @param {number} [ms] */
   silence(ms=250){want=false;apply(ms);if(took){took=false;}},
   /** This page wants music (it has something to play). */
   play(on=true){want=!!on;apply();},
   /** The context runs (after a gesture, while the page is visible) or does not. */
   able(on){able=!!on;apply(120);},
   /** As a frame: stop the page above. */
   take(){took=true;try{host()?.hold(id);}catch{}},
   give(){if(!took)return;took=false;try{host()?.release(id);}catch{}},
   /** As the page above: every frame's music stops and every hold is dropped. This page starts
    *  again once the frame's fade is over, so the two are never heard together. */
   clear(){
    let frames=0;
    try{for(const f of win.document.querySelectorAll('iframe'))try{const s=f.contentWindow?.[STAGE_KEY];if(s?.silence){s.silence(120);frames++;}}catch{}}catch{}
    holds.clear();
    if(frames&&typeof win.setTimeout==='function')win.setTimeout(()=>apply(),300);else apply();
   },
   get held(){return holds.size>0;},
   get sounding(){return sounding;},
   stats:()=>({...(music.stats?.()||{}),held:holds.size>0,want,able,sounding}),
   probe:()=>music.probe?.()??null,
   /** Set by the page, for a test: its master and music levels, and a tap on its music bus. */
   levels:/** @type {null|(()=>any)} */(null),bus:/** @type {null|(()=>any)} */(null),
  };
  try{win[STAGE_KEY]=stage;}catch{}
  return stage;
 }

 // ---------------------------------------------------------------- interface sounds
 // Layers in the audio layer's own recipe form (audio-layer.js), so any of the three mixers plays them.
 const t=(freq,to,duration,gain,type='sine',delay=0)=>Object.freeze({kind:'tone',freq,to,duration,gain,type,delay});
 const n=(from,to,duration,gain,delay=0)=>Object.freeze({kind:'noise',from,to,duration,gain,delay,filter:'bandpass'});
 const UI_CUES=Object.freeze({
  focus:[t(1250,1250,.035,.022)],
  press:[t(620,880,.06,.055,'triangle')],
  confirm:[t(660,660,.09,.06,'triangle'),t(990,990,.09,.06,'triangle',.07),t(1320,1320,.2,.06,'triangle',.14)],
  back:[t(700,420,.09,.05,'triangle')],
  open:[t(420,760,.12,.05),n(1200,3800,.1,.02)],
  close:[t(760,380,.11,.045)],
  tab:[t(980,980,.04,.04,'triangle'),t(1310,1310,.05,.04,'triangle',.04)],
  toggle:[t(840,1050,.05,.045,'triangle')],
  error:[t(190,180,.12,.05,'square'),t(150,140,.14,.05,'square',.11)],
  tick:[t(1500,1100,.025,.03,'square')],
  count:[t(880,880,.09,.07)],
  go:[t(1320,1320,.28,.08),t(1980,1980,.28,.03)],
  reveal1:[t(523,523,.5,.07),t(784,784,.5,.04,'sine',.05)],
  reveal2:[t(523,523,.6,.07),t(659,659,.6,.05,'sine',.05),t(784,784,.6,.04,'sine',.1)],
  reveal3:[t(523,523,.8,.07),t(659,659,.8,.05,'sine',.05),t(784,784,.8,.05,'sine',.1),t(1046,1046,.8,.04,'sine',.15)],
  reveal4:[t(523,523,1,.07),t(659,659,1,.05,'sine',.05),t(784,784,1,.05,'sine',.1),t(1046,1046,1,.05,'sine',.15),t(1318,1318,1,.04,'sine',.2),n(900,7000,.8,.025)],
  reveal5:[t(523,523,1.3,.07),t(659,659,1.3,.06,'sine',.05),t(784,784,1.3,.06,'sine',.1),t(1046,1046,1.3,.05,'sine',.15),t(1318,1318,1.3,.05,'sine',.2),t(1568,1568,1.3,.04,'sine',.25),n(700,9000,1.2,.035)],
 });
 /** No more interface voices than this at once, and no two closer than the gap. */
 const UI_LIMIT=3,UI_GAP=.045;
 const CONFIRM=/^(claim-button|sell-shards|repair|quick-repair|fleet-roll|spin-button|step-confirm|faction-deposit|faction-sheet-deposit)$/;
 /** Which cue a control makes. Pure: `c` describes the control, not the DOM.
  *  @param {'click'|'focus'|'open'|'close'|'change'|'invalid'} event
  *  @param {{tag?:string,type?:string,role?:string,id?:string,classes?:string[],disabled?:boolean,close?:boolean,cue?:string,keyboard?:boolean}} [c]
  *  @returns {string|null} */
 function uiCue(event,c={}){
  const has=k=>!!c.classes?.includes(k),tag=(c.tag||'').toLowerCase();
  if(c.cue==='none')return null;
  if(event==='open')return 'open';
  if(event==='close')return 'close';
  if(event==='invalid')return 'error';
  const control=tag==='button'||tag==='summary'||tag==='select'||c.role==='tab'||c.role==='button'||c.role==='switch'||has('ak-btn')||has('ak-tab')||has('ak-chip')||has('hub-chip')||(tag==='input'&&['checkbox','radio','range','button','submit'].includes(c.type||''));
  if(!control)return null;
  if(event==='focus')return c.keyboard?'focus':null;
  if(event==='change')return c.type==='range'||tag==='select'?'tick':null;
  if(event!=='click')return null;
  if(c.disabled)return 'error';
  if(c.cue&&UI_CUES[c.cue])return c.cue;
  if(c.role==='tab'||has('ak-tab'))return 'tab';
  if(c.close)return 'back';
  if(has('sheet-go')||CONFIRM.test(c.id||''))return 'confirm';
  if(c.role==='switch'||c.type==='checkbox'||c.type==='radio')return 'toggle';
  if(c.type==='range'||tag==='select')return null;
  return 'press';
 }
 /** At most UI_LIMIT interface voices, none within UI_GAP of the last. `allow(now, seconds)` says
  *  whether a cue of that length may start at clock time `now`, and counts it when it may. */
 function createUiGate(limit=UI_LIMIT,gap=UI_GAP){
  let last=-Infinity;
  /** @type {number[]} */ let ends=[];
  return {allow(now,seconds=.1){
   if(now<last)last=-Infinity;
   ends=ends.filter(e=>e>now);
   if(now-last<gap||ends.length>=limit)return false;
   last=now;ends.push(now+seconds);
   return true;
  },get voices(){return ends.length;}};
 }
 /** Seconds a cue's layers last. @param {readonly any[]} layers */
 const cueLength=layers=>layers.reduce((m,l)=>Math.max(m,(l.delay||0)+(l.duration||0)),0);
 /** Delegated listeners for the kit's controls: one set on the document, nothing per control.
  *  `play(cue)` is the page's own mixer. Returns a function that removes them.
  *  @param {any} doc @param {(cue:string)=>void} play @param {{skip?:string[]}} [o] */
 function bindUi(doc,play,o={}){
  if(!doc?.addEventListener)return ()=>{};
  const skip=new Set(o.skip||[]);
  const pick='button,summary,select,input,[role=tab],[role=button],[role=switch],.ak-btn,.ak-tab,.ak-chip,.hub-chip';
  const describe=el=>({tag:el.tagName,type:el.type,role:el.getAttribute?.('role')||'',id:el.id,classes:[...(el.classList||[])],
   disabled:el.disabled===true||el.getAttribute?.('aria-disabled')==='true',cue:el.dataset?.cue,
   close:el.dataset?.close!==undefined||/^(close|back)\b/i.test(el.getAttribute?.('aria-label')||'')});
  const fire=(event,el,extra)=>{
   try{
    const target=el?.closest?.(pick);
    const cue=uiCue(event,target?{...describe(target),...extra}:{});
    if(cue&&!skip.has(cue))play(cue);
   }catch{}
  };
  const click=e=>fire('click',e.target);
  const focus=e=>{let keyboard=false;try{keyboard=!!e.target?.matches?.(':focus-visible');}catch{}if(keyboard)fire('focus',e.target,{keyboard});};
  const change=e=>fire('change',e.target);
  const invalid=e=>fire('invalid',e.target);
  doc.addEventListener('click',click,true);doc.addEventListener('focusin',focus,true);
  doc.addEventListener('change',change,true);doc.addEventListener('invalid',invalid,true);
  // A sheet opening or closing: the `open` attribute of a dialog, and nothing else, is watched.
  let watch=null;
  try{
   const Observer=doc.defaultView?.MutationObserver;
   if(Observer&&doc.documentElement){
    watch=new Observer(list=>{
     for(const m of list){
      const el=m.target;
      if(el.tagName!=='DIALOG'||el.dataset?.cue==='none')continue;
      const cue=el.hasAttribute('open')?'open':'close';
      if(!skip.has(cue))try{play(cue);}catch{}
      break;
     }
    });
    watch.observe(doc.documentElement,{attributes:true,attributeFilter:['open'],subtree:true});
   }
  }catch{}
  return ()=>{
   doc.removeEventListener('click',click,true);doc.removeEventListener('focusin',focus,true);
   doc.removeEventListener('change',change,true);doc.removeEventListener('invalid',invalid,true);
   watch?.disconnect();
  };
 }

 return Object.freeze({STEPS,LAYERS,POLY,STATES,STINGERS,SETTINGS_KEY,STAGE_KEY,UI_CUES,UI_LIMIT,UI_GAP,
  hz,validate,plan,nextBar,onGrid,fadeFor,readSettings,mixLevels,createMusic,createStage,createTap,uiCue,bindUi,createUiGate,cueLength});
})();
