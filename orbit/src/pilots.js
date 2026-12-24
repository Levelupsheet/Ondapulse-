// Ground pilots the player can choose in the hangar. There is one suit model; a pilot is a
// livery on that model plus one of the two suit loadouts the server accepts ('scout' or
// 'warden'). The loadout carries the real trade-off: speed and strike power against armour.
// The hangar stores the chosen id under PILOT_KEY; an absent or unknown id is the first entry.
export const PILOT_KEY='abyss.pilot.v1'
export const PILOTS=Object.freeze([
 {id:'vanguard',name:'Vanguard',loadout:'scout',summary:'Ivory scout suit. Fast, 120 HP, strike 11.',
  swatch:['#d6d9d3','#986d48','#51ffff'],livery:null},
 {id:'bulwark',name:'Bulwark',loadout:'warden',summary:'Gunmetal plated suit. 155 HP, slower, strike 9.',
  swatch:['#4d5a66','#e0782a','#ffb347'],livery:{trim:0xe0782a,enamel:0x4d5a66,energy:0xffb347,plate:0x56636f,accent:0xe0782a}},
 {id:'wraith',name:'Wraith',loadout:'scout',summary:'Black and violet scout suit. Fast, 120 HP, strike 11.',
  swatch:['#1c1b29','#7a5cff','#c06bff'],livery:{trim:0x7a5cff,enamel:0x1c1b29,energy:0xc06bff,plate:0x2a2740,accent:0x8f6bff}},
 {id:'ember',name:'Ember',loadout:'warden',summary:'Crimson plated suit. 155 HP, slower, strike 9.',
  swatch:['#8f1d24','#f2c35a','#ff6a3d'],livery:{trim:0xf2c35a,enamel:0x8f1d24,energy:0xff6a3d,plate:0x7a2a2e,accent:0xf2c35a}}
].map(p=>Object.freeze(p)))
export const pilotFor=id=>PILOTS.find(p=>p.id===id)||PILOTS[0]
export function storedPilot(storage){
 try{return pilotFor((storage||globalThis.localStorage)?.getItem(PILOT_KEY))}catch{return PILOTS[0]}
}
