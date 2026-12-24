import {course} from './sim.mjs'
// A single rolling lap using Quantum's fixed step. Three characters per tick
// fit 240 ticks in one existing flight request, including its session fields.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
export function packDrive([steer,gas,brake,boost,,use]){
 const signed=n=>Math.round(Math.max(-1,Math.min(1,n))*31)+31
 const bits=signed(steer)|(Math.round(Math.max(0,Math.min(1,gas))*31)<<6)|(Math.round(Math.min(1,Math.max(0,brake))*15)<<12)|
            (+!!boost<<16)|(+!!use<<17)
 return alphabet[bits&63]+alphabet[(bits>>6)&63]+alphabet[bits>>12]
}
export function unpackDrive(word){
 const a=alphabet.indexOf(word[0]),b=alphabet.indexOf(word[1]),c=alphabet.indexOf(word[2])
 if(a<0||a>62||b<0||b>31||c<0)throw Error('Invalid race controls')
 return [(a-31)/31,b/31,(c&15)/15,(c>>4)&1,0,c>>5]
}
// Rival skill by stage: a gentler first race and a slower climb to the same ceiling.
export const rivalLevel=stage=>Math.min(5,1.7+(Math.max(2,stage)-2)*.38)
export function rollingGrid(game,stage=2){
 game.wormhole=true
 game.level=rivalLevel(stage)
 const c=game.c=course(game.c.id,619+game.c.id,true)
 c.items=Array.from({length:18},(_,i)=>({
  s:c.length*(i+1)/19,x:((i*5+c.id+1)%3-1)*c.w*.52,
  kind:['Hyperdrive','Seeker','Aegis','EMP','Mine'][(i*2+Math.floor(i/5)+c.id)%5]
 }))
 c.mapScale=96/Math.max(...c.points.map(p=>Math.max(Math.abs(p.z),Math.abs(p.x)*.78)))
 for(const car of game.cars){
  car.v=168;car.s=car.grid=-Math.floor((5-car.i)/2)*32
 }
 return game
}
export const circuitFor=stage=>(stage-2)%8
