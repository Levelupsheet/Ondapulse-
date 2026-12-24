// Local presentation timing. Keep timestamps only, never account or game data.
// No additional animation loop, allocations or DOM writes during combat.
//
// The same file serves the flight (SheeT src/frame-meter.js), the planet and the race, byte for
// byte (test: orbit/test/frame-gate.test.mjs). It keeps the last 30 seconds of frame times, the
// transition marks a runtime sets, and the known causes of a stall (a program compiled, a texture
// created, a long task). Nothing here is ever drawn for a player: runtimes publish it on
// `window.__frames` only when the page was opened with ?debug=1 or built for tests.
//
// Marks. `mark('cut:flight-planet:start')` and `mark('cut:flight-planet:end')` bound a span.
//   cut:*   the picture changes hands between two runtimes. Budget: no gap over 50 ms, no cause.
//   play:*  the player is in control. Budget: no gap over 33 ms, no cause.
//   load:*  work hidden behind a covering shot. Causes are expected here and gaps are not judged,
//           because the cover is driven by the compositor, not by this frame loop.
//   cover:* the time a covering shot is on screen, from the last frame of one runtime to the first
//           real frame of the next. Reported, not judged, for the same reason; its length is the
//           number to watch (package L: under 4 s).
// 34, not 33: two display frames at 60 Hz are 33.3 ms, and package L allows "no gap over 33 ms" in that sense.
export const BUDGET=Object.freeze({cut:50,play:34,lowPowerCut:100,lowPowerPlay:66});
// Five minutes at 60 Hz, half that at 120 Hz: long enough for a whole race or ground fight.
const SIZE=18000,MARKS=256,CAUSES=512;
/** Frame statistics and judged spans for a list of frame timestamps, marks and causes on one clock.
 *  @param {number[]} samples  @param {{name:string,t:number}[]} marks  @param {{kind:string,t:number,n:number}[]} causes */
export function summarise(samples,marks,causes){
 const n=Math.max(0,samples.length-1);
 /** @param {number} from  @param {number} to */
 const stats=(from,to)=>{
  let frames=0,worst=0,worstAt=0;const g=[];
  for(let i=1;i<=n;i++){
   // Only the part of a gap that lies inside the span belongs to it.
   const end=samples[i],gap=end-Math.max(samples[i-1],from);
   if(end>from&&end<=to){frames++;g.push(gap);if(gap>worst){worst=gap;worstAt=end;}}
  }
  g.sort((a,b)=>a-b);
  /** @param {number} k */
  const q=k=>g.length?g[Math.min(g.length-1,Math.ceil(g.length*k)-1)]:0;
  return {frames,worst,worstAt,p50:q(.5),p95:q(.95),p99:q(.99)};
 };
 const spans=[];
 for(let i=0;i<marks.length;i++){
  const m=marks[i];
  if(!m.name.endsWith(':start'))continue;
  const name=m.name.slice(0,-6),end=marks.slice(i+1).find(x=>x.name===name+':end');
  if(!end)continue;
  const kind=name.split(':')[0];
  const inside=causes.filter(c=>c.t>=m.t&&c.t<=end.t);
  const s=stats(m.t,end.t);
  const budget=kind==='cut'?BUDGET.cut:kind==='play'?BUDGET.play:0;
  spans.push({name,kind,start:m.t,end:end.t,ms:end.t-m.t,...s,causes:inside,budget,
   // A span fails for a cause in every environment, and for a gap where frame times are real.
   // A span in which nothing was drawn at all is a freeze as long as the span.
   stalled:(kind==='cut'||kind==='play')&&inside.length>0,over:budget>0&&(s.frames?s.worst:end.t-m.t)>budget});
 }
 const elapsed=n?samples[n]-samples[0]:0;
 return {seconds:elapsed/1000,fps:elapsed>0?1000*n/elapsed:0,...stats(-Infinity,Infinity),spans};
}
/** Put the reports of a host page and the frames inside it on one clock. A frame on screen is a
 *  frame whichever runtime drew it, so a cut that starts in one and ends in another can be judged.
 *  @param {{origin:number,samples:number[],marks:{name:string,t:number}[],causes:{kind:string,t:number,n:number}[]}[]} reports */
export function merge(reports){
 const base=Math.min(...reports.map(r=>r.origin));
 const samples=reports.flatMap(r=>r.samples.map(t=>t+r.origin-base)).sort((a,b)=>a-b);
 const marks=reports.flatMap(r=>r.marks.map(m=>({name:m.name,t:m.t+r.origin-base}))).sort((a,b)=>a.t-b.t);
 // A host and the frames inside it share one main thread, so each reports the same long task: keep one.
 const causes=reports.flatMap(r=>r.causes.map(c=>({...c,t:c.t+r.origin-base}))).sort((a,b)=>a.t-b.t)
  .filter((c,i,all)=>!(c.kind==='longtask'&&all.slice(Math.max(0,i-4),i).some(p=>p.kind==='longtask'&&p.n===c.n&&Math.abs(p.t-c.t)<8)));
 return {origin:base,...summarise(samples,marks,causes),samples,marks,causes};
}
export function frameMeter(){
 const times=new Float64Array(SIZE);
 let cursor=0,count=0,fresh=0;
 /** @type {{name:string,t:number}[]} */
 const marks=[];
 /** @type {{kind:string,t:number,n:number}[]} */
 const causes=[];
 /** @type {Record<string,number>} */
 const last={};
 const origin=typeof performance==='object'&&Number.isFinite(performance.timeOrigin)?performance.timeOrigin:0;
 const clock=()=>typeof performance==='object'?performance.now():0;
 /** @param {number} i */
 const at=i=>times[(cursor+SIZE-1-i)%SIZE];
 /** @param {string} kind  @param {number} [n]  @param {number} [t] */
 function cause(kind,n=1,t=clock()){
  if(causes.length>=CAUSES)causes.shift();
  causes.push({kind,t,n});
 }
 return {
  origin,
  /** Start the on-screen reading again (after a pause or a change of renderer). The record a gate
   *  reads keeps its frames and marks: a seam is exactly where a reading is reset. */
  reset(){fresh=0;},
  /** @param {number} now requestAnimationFrame timestamp
   *  @param {Record<string,number>} [counters] renderer counters; a rise since the last frame is a cause */
  sample(now,counters){
   if(!Number.isFinite(now))return;
   times[cursor]=now;
   cursor=(cursor+1)%SIZE;
   count=Math.min(count+1,SIZE);fresh=Math.min(fresh+1,SIZE);
   if(counters)for(const k in counters){
    const v=counters[k];
    if(!Number.isFinite(v))continue;
    if(k in last&&v>last[k])cause(k,v-last[k],now);
    last[k]=v;
   }
  },
  /** @param {string} name  @param {number} [t] */
  mark(name,t=clock()){
   if(marks.length>=MARKS)marks.shift();
   marks.push({name,t});
  },
  cause,
  /** Everything a gate needs, computed only when asked. Times are in this page's clock; add
   *  `origin` to compare with another frame's report (see merge). */
  report(){
   const n=count,samples=new Array(n);
   for(let i=0;i<n;i++)samples[i]=at(n-1-i);
   return {origin,...summarise(samples,marks,causes),samples,marks:marks.slice(),causes:causes.slice()};
  },
  /** @param {string} backend
   * @param {string} [details] */
  read(backend,details=''){
   if(fresh<2)return '';
   const newest=at(0);
   let frames=1;
   while(frames+1<fresh&&newest-at(frames)<10000)frames++;
   const elapsed=newest-at(frames);
   if(elapsed<1000)return '';
   const title=backend+' · '+(1000*frames/elapsed).toFixed(1)+' FPS over '+(elapsed/1000).toFixed(1)+' s';
   if(!details)return title;
   // Calculate percentiles only when the pilot opens the menu.
   const gaps=Array.from({length:frames},(_,i)=>at(i)-at(i+1)).sort((a,b)=>a-b);
   /** @param {number} k */
   const q=k=>gaps[Math.ceil(frames*k)-1].toFixed(1);
   return title+' · '+details+' · p50 / p95 / p99  '+q(.5)+' / '+q(.95)+' / '+q(.99)+' ms';
  }
 };
}
/** One meter per page. Published for a gate only on a debug or test page (O-23: never on a player's screen).
 *  @param {boolean} [publish] */
export function pageMeter(publish){
 const g=/** @type {any} */(globalThis);
 if(g.__abyssFrames)return g.__abyssFrames;
 const meter=frameMeter();
 g.__abyssFrames=meter;
 const debug=publish??(typeof location==='object'&&new URLSearchParams(location.search).get('debug')==='1');
 if(debug){
  g.__frames=meter;
  g.__frameGate={merge,gate,summarise,BUDGET};
  // Chromium reports main-thread tasks over 50 ms; Safari does not, so device numbers come from captures.
  try{new PerformanceObserver(list=>{for(const e of list.getEntries())meter.cause('longtask',Math.round(e.duration),e.startTime);}).observe({entryTypes:['longtask']});}catch{}
 }
 return meter;
}
/** A frame is about to be removed: keep its record beside the host's, so the gate can still read
 *  the marks it set on its way out. Does nothing on a player's page.
 *  @param {any} win the frame's window */
export function adopt(win){
 const g=/** @type {any} */(globalThis);
 if(!g.__frames)return;
 try{const r=win?.__frames?.report();if(r)(g.__frameReports??=[]).push(r);}catch{}
}
/** Verdict for a report: the spans that break the gate. `timed` is false under software rendering,
 *  where frame gaps mean nothing and only causes are judged.
 *  @param {{spans:{name:string,ms:number,worst:number,budget:number,stalled:boolean,over:boolean,causes:{kind:string,n:number}[]}[]}} report
 *  @param {boolean} [timed] */
export function gate(report,timed=false){
 return report.spans.filter(s=>s.stalled||timed&&s.over).map(s=>({name:s.name,ms:Math.round(s.ms),worst:Math.round(s.worst),budget:s.budget,
  causes:s.causes.map(c=>c.kind+(c.n>1?'×'+c.n:''))}));
}
