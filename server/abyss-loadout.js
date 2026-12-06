// Rarity maps to original ship color. Keep this table identical in the practice client.
export const SHIP_LOADOUTS=Object.freeze({
 red:Object.freeze({rarity:'Common',armor:12,ammo:300}),
 green:Object.freeze({rarity:'Uncommon',armor:16,ammo:400}),
 blue:Object.freeze({rarity:'Rare',armor:20,ammo:500}),
 orange:Object.freeze({rarity:'Epic',armor:26,ammo:650}),
 purple:Object.freeze({rarity:'SHEET',armor:32,ammo:800})
});
export function shipLoadout(color){
 if(!Object.hasOwn(SHIP_LOADOUTS,color))throw Error('Invalid ship color');
 return SHIP_LOADOUTS[color];
}
