// Local presentation timing. Keep timestamps only, never account or game data.
// No additional animation loop, allocations or DOM writes during combat.
export function frameMeter(){
 const times=new Float64Array(601);
 let cursor=0,count=0;
 return {
  reset(){cursor=count=0;},
  /** @param {number} now requestAnimationFrame timestamp */
  sample(now){
   if(!Number.isFinite(now))return;
   times[cursor]=now;
   cursor=(cursor+1)%times.length;
   count=Math.min(count+1,times.length);
  },
  /** @param {string} backend
   * @param {string} [details] */
  read(backend,details=''){
   if(count<2)return '';
   const at=i=>times[(cursor+times.length-1-i)%times.length];
   const newest=at(0);
   let frames=1;
   while(frames+1<count&&newest-at(frames)<10000)frames++;
   const elapsed=newest-at(frames);
   if(elapsed<1000)return '';
   const title=backend+' · '+(1000*frames/elapsed).toFixed(1)+' FPS over '+(elapsed/1000).toFixed(1)+' s';
   if(!details)return title;
   // Calculate percentiles only when the pilot opens the menu.
   const gaps=Array.from({length:frames},(_,i)=>at(i)-at(i+1)).sort((a,b)=>a-b);
   const q=k=>gaps[Math.ceil(frames*k)-1].toFixed(1);
   return title+' · '+details+' · p50 / p95 / p99  '+q(.5)+' / '+q(.95)+' / '+q(.99)+' ms';
  }
 };
}
