export const products = [
  { id:'onda', preview:'Coming soon: a unified workspace for market research, watchlists, portfolios and financial health.', name:'OndaSheeT', role:'Financial intelligence', tagline:'A smarter financial workspace is coming soon.', action:'Preview · Coming soon', status:'In development' },
  { id:'abyss', preview:'Fly solo as a guest or sign in to save your ship. Raid planets, race through wormholes and extract with 20 shards.', name:'SheeTy Abyss', role:'Arcade gaming', tagline:'Enter the abyss. Defy gravity. Survive.', action:'Play Game', status:'Launch awaiting deployment' },
  { id:'gaming', preview:'Browse Warzone, Apex Legends and Battlefield highlights in Creator Corner.', name:'SheeT Gaming', role:'Creator Corner', tagline:'Clutch moments. Insane plays. Unfiltered gaming.', action:'Explore highlights' }
];
export const games = [
  {id:'quantum', name:'Quantum SheeT', role:'Wormhole racing', tagline:'Race your Abyss ship through the wormhole circuit.', preview:'Pilot your ship through alien worlds and black holes. Race on desktop or mobile with touch, keyboard or controller.', action:'Launch race'},
];
export const futureExperiences = [
  {id:'ascension', name:'SheeTy Abyss: Ascension', role:'PC extraction adventure', tagline:'Choose a faction. Recover the keys to a dying galaxy.', preview:'In 2186, two factions race to recover three keys before TON 619 consumes the Milky Way. Fly to contested planets, defeat their guardians and extract with your discoveries.', status:'Coming soon'},
];
export function productLauncher(product, origin) {
  if (!origin) return null;
  if (!['onda','abyss'].includes(product) || !['https://' + product + '.sheethole.net', 'https://' + product + '-staging.sheethole.net'].includes(origin)) throw new Error('Unexpected product destination');
  return origin + '/';
}
