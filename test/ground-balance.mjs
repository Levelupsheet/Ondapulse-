// Balance tables for the ground bosses: scripted pilots (test/ground-pilots.js) of three levels, each kit,
// each boss, `seeds` runs each.   node test/ground-balance.mjs [seeds=24] [stages=1,2,3] [pair]
// Prints win rate, mean time of a win, mean damage taken, and per phase the mean seconds and damage.
import {PILOT_IDS,HZ,bossFor} from '../server/expedition-sim.js'
import {bossFight} from './ground-pilots.js'

const seeds=Number(process.argv[2])||24,stages=(process.argv[3]||'1,2,3').split(',').map(Number),pair=process.argv[4]==='pair'
const LEVELS=['careless','competent','expert'],mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0
const row=(kit,stage,level,opts={})=>{
 const runs=[]
 for(let seed=1;seed<=seeds;seed++)runs.push(bossFight(kit,stage,level,seed,opts))
 const wins=runs.filter(r=>r.won),causes={},by={}
 for(const r of runs)for(const [k,n] of Object.entries(r.sources))by[k]=(by[k]||0)+n/runs.length
 for(const r of runs)if(r.cause)causes[r.cause]=(causes[r.cause]||0)+1
 return {win:wins.length/runs.length,time:mean(wins.map(r=>r.ticks/HZ)),all:mean(runs.map(r=>r.ticks/HZ)),taken:mean(runs.map(r=>r.taken)),takenWin:mean(wins.map(r=>r.taken)),
  phases:[0,1,2].map(i=>[mean(wins.map(r=>r.phases[i].ticks/HZ)),mean(wins.map(r=>r.phases[i].taken))]),causes,by,timeouts:runs.filter(r=>!r.won&&!r.failed).length}
}
const pad=(v,n)=>String(v).padStart(n)
for(const stage of stages){
 console.log('\n'+bossFor(stage).toUpperCase()+' (stage '+stage+')'+(pair?' · two pilots':'')+' · '+seeds+' seeds')
 console.log('kit       script     win%  win s  dmg(all) dmg(win)   p1 s/dmg    p2 s/dmg    p3 s/dmg   lost to')
 const kits=pair?[['vanguard','bulwark'],['bulwark','wraith'],['wraith','ember'],['ember','vanguard'],['bulwark','ember'],['vanguard','wraith']]:PILOT_IDS.map(k=>[k])
 for(const [kit,mate] of kits)for(let level=0;level<3;level++){
  const r=row(kit,stage,level,mate?{pair:mate}:{})
  console.log((mate?kit.slice(0,4)+'+'+mate.slice(0,4):kit).padEnd(10)+LEVELS[level].padEnd(10)+pad(Math.round(r.win*100),4)+pad(r.time.toFixed(0),7)+pad(r.taken.toFixed(0),9)+pad(r.takenWin.toFixed(0),9)+'  '+
   r.phases.map(([s,d])=>pad(s.toFixed(0),4)+'/'+pad(d.toFixed(0),3)).join('    ')+'   '+Object.entries(r.causes).sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+' '+n).join(', ')+(r.timeouts?' timeouts '+r.timeouts:'')+(process.env.BY?'  | '+Object.entries(r.by).sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+' '+n.toFixed(0)).join(' '):''))
 }
}
