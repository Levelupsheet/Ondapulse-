// Route measurements for one wormhole circuit: distance, turn variety, grade, straights.
import {course,tracks} from '../../quantum/src/sim.mjs'
export function profile(id,c=course(id,619+id,true)){
 const P=c.points,n=2048,ds=c.length/n
 let turns=0,side=0,straight=0,run=0,longest=0,sharp=0,climb=0,lo=Infinity,hi=-Infinity,maxGrade=0,esses=0,lastTurnAt=-1e9,lastSide=0
 const sectors=Array.from({length:8},()=>({k:0,g:0}))
 for(let i=0;i<n;i++){
  const p=P[i],q=P[i+1],g=(q.y-p.y)/ds,k=p.k
  lo=Math.min(lo,p.y);hi=Math.max(hi,p.y);if(g>0)climb+=q.y-p.y;if(!p.loop)maxGrade=Math.max(maxGrade,Math.abs(g))
  const s=Math.abs(k)>.16?Math.sign(k):0
  if(s&&s!==side){turns++;if(lastSide&&s!==lastSide&&p.s-lastTurnAt<900)esses++;lastSide=s;lastTurnAt=p.s}
  if(s)lastTurnAt=p.s
  side=s||(Math.abs(k)<.06?0:side)
  if(Math.abs(k)>.5)sharp+=ds
  if(Math.abs(k)<.06&&Math.abs(g)<.03){straight+=ds;run+=ds;longest=Math.max(longest,run)}else run=0
  const sec=sectors[Math.floor(i/256)];sec.k+=Math.abs(k)/256;sec.g+=Math.abs(g)/256
 }
 return {id,name:tracks[id],km:+(c.length/1000).toFixed(2),width:c.w,turns,esses,sharpKm:+(sharp/1000).toFixed(2),flatStraightPct:+(100*straight/c.length).toFixed(1),
  longestStraightM:Math.round(longest),elevation:Math.round(hi-lo),climbM:Math.round(climb),maxGradePct:+(100*maxGrade).toFixed(1),
  sectors:sectors.map(s=>s.k.toFixed(2)+'/'+(100*s.g).toFixed(0)).join(' '),zones:c.zones.map(z=>z.kind[0]+(z.kind==='well'?'w':'')).join('')}
}
if(process.argv[1].endsWith('course-profile.mjs'))for(const id of process.argv.slice(2).map(Number))console.log(JSON.stringify(profile(id)))
