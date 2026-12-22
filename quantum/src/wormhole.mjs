// A single rolling lap using Quantum's fixed step. Three characters per tick
// fit 240 ticks in one existing flight request, including its session fields.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
export function packDrive([steer,,brake,boost,slide,reset]){
 const signed=n=>Math.round(Math.max(-1,Math.min(1,n))*31)+31
 const bits=signed(steer)|(signed(slide)<<6)|(Math.round(Math.min(1,Math.max(0,brake))*15)<<12)|
            (+!!boost<<16)|(+!!reset<<17)
 return alphabet[bits&63]+alphabet[(bits>>6)&63]+alphabet[bits>>12]
}
export function unpackDrive(word){
 const a=alphabet.indexOf(word[0]),b=alphabet.indexOf(word[1]),c=alphabet.indexOf(word[2])
 if(a<0||a>62||b<0||b>62||c<0)throw Error('Invalid race controls')
 return [(a-31)/31,(c&15)?0:1,(c&15)/15,(c>>4)&1,(b-31)/31,c>>5]
}
export function rollingGrid(game){
 for(const car of game.cars)car.v=168
 return game
}
export const circuitFor=stage=>(stage-2)%8
