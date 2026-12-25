// Work that shares its thread with a picture on screen is done a few milliseconds at a time
// (directive 5.2). A planet warming up runs on the thread of the flight that is still being
// played: one long task there is a frame the pilot loses.
/** For a canvas that is painted once and becomes a texture. The browser paints an ordinary canvas
 *  in its GPU process, later and all at once, and compiles its own shaders there the first time:
 *  traced while a planet warmed, that held the GPU process for 75 to 160 ms at a time, the game on
 *  screen could not present a frame, and this page's next call into WebGL waited 130 ms for it.
 *  With this the canvas is painted here, in memory, as the calls are made, where the work can be
 *  measured and sliced. */
export const CPU_CANVAS:CanvasRenderingContext2DSettings={willReadFrequently:true}
let channel:MessageChannel|null=null
const waiting:(()=>void)[]=[]
/** Resolves in a new task: whatever else is queued on this thread (a frame, input) runs first.
 *  A message, not scheduler.yield(): where that exists (Chromium) what follows it is run ahead of
 *  ordinary tasks, and a frame is one of those. Traced in the gate (qa/v32): a warm-up sliced into
 *  tasks of 6 to 30 ms still let the page on screen draw only every 100 ms, the point at which the
 *  browser steps in for a starved frame, though no task was long. A message waits its turn behind
 *  a frame that is already due, so a frame is late by one slice at most. */
export function nextTask():Promise<void>{
 if(typeof MessageChannel!=='function')return new Promise(done=>setTimeout(done,0))
 // A timer is clamped to four milliseconds once it nests; a message is not.
 if(!channel){
  channel=new MessageChannel()
  channel.port1.onmessage=()=>waiting.shift()?.()
 }
 return new Promise(done=>{waiting.push(done);channel!.port2.postMessage(0)})
}
/** Call between pieces of work. It yields once `budget` milliseconds have been used since the last
 *  yield, and at once with `now` (before a piece known to be long, so that it starts a task of its
 *  own). The label names the piece just finished: a test build lists the pieces that ran long. */
export type Pause=((label?:string,now?:boolean)=>Promise<void>)&{budget:number}
export function slicer(budget=6):Pause{
 let from=performance.now()
 const record=import.meta.env.MODE==='test'
 const pause=(async(label?:string,now=false)=>{
  const used=performance.now()-from
  if(used<pause.budget&&!now)return
  if(record&&used>=16)((globalThis as {__slices?:unknown[][]}).__slices??=[]).push([Math.round(from),label||'',Math.round(used)])
  await nextTask()
  from=performance.now()
 }) as Pause
 pause.budget=budget
 return pause
}
