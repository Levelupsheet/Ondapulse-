export const products = [
  { id:'onda', preview:'Coming soon: a unified workspace for market research, watchlists, portfolios and financial health.', name:'OndaSheeT', role:'Financial intelligence', tagline:'Explore the preview of a financial research workspace.', action:'Preview · Coming soon', status:'In development' },
  { id:'abyss', preview:'One flight, five steps. Play as a guest, or sign in to keep your ship.',
    steps:['Roll a ship in the hangar and launch.','Clear the wave, then beat the guardian of the stage.','Land on its planet for salvage and a boss crystal, or fly on.','Fly into a wormhole to race. A better place skips more of the wave.','Hold Extract to bank your shards. Then deposit crystals with your faction and repair the hull.'],
    name:'SheeTy Abyss', role:'Space combat', tagline:'Fly, beat the guardian, land on its planet and race the wormhole. Extract to bank your shards.', action:'Play SheeTy Abyss', status:'Launch awaiting deployment' },
  { id:'gaming', preview:'Watch public clips and find the creators behind them.', name:'SheeT Gaming', role:'Creator Corner', tagline:'Watch selected gameplay clips from SheeT Gaming.', action:'Explore highlights' }
];
export const games = [
  {id:'quantum', name:'Quantum SheeT', role:'Wormhole racing', tagline:'Race your Abyss ship through the wormhole circuit.', preview:'Pilot your ship through alien worlds and black holes. Race on desktop or mobile with touch, keyboard or controller.', action:'Launch race'},
];
export const futureExperiences = [
  {id:'ascension', name:'Ascension', role:'PC extraction adventure', tagline:'A separate PC adventure in the Abyss universe.', preview:'In 2186, two factions race to recover three keys before TON 619 consumes the Milky Way. Fly to contested planets, defeat their guardians and extract with your discoveries.', status:'Coming soon'},
];
export function productLauncher(product, origin) {
  if (!origin) return null;
  if (!['onda','abyss'].includes(product) || !['https://' + product + '.sheethole.net', 'https://' + product + '-staging.sheethole.net'].includes(origin)) throw new Error('Unexpected product destination');
  return origin + '/';
}
