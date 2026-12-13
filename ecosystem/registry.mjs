export const products = [
  { id:'onda', preview:'Coming soon: a unified workspace for market research, watchlists, portfolios and financial health.', name:'OndaSheeT', role:'Financial intelligence', tagline:'A smarter financial workspace is coming soon.', action:'Preview · Coming soon', status:'In development' },
  { id:'cheat', preview:'Practice certification questions, train for technical interviews and progress through fantasy battles.', name:'CheaTSheeT', role:'Learning and career development', tagline:'Knowledge is your weapon.', action:'Launch Experience' },
  { id:'abyss', preview:'Sign in to fly through endless sectors. Collect 20 shards to extract, save your stage and upgrade your ship.', name:'SheeTy Abyss', role:'Arcade gaming', tagline:'Enter the abyss. Defy gravity. Survive.', action:'Play Game', status:'Launch awaiting deployment' },
  { id:'gaming', preview:'Browse Warzone, Apex Legends and Battlefield highlights in Creator Corner.', name:'SheeT Gaming', role:'Creator Corner', tagline:'Clutch moments. Insane plays. Unfiltered gaming.', action:'Explore highlights' }
];
export const futureExperiences = [
  {id:'ascension', name:'SheeTy Abyss: Ascension', role:'PC extraction adventure', tagline:'Choose a faction. Recover the keys to a dying galaxy.', preview:'In 2186, two factions race to recover three keys before TON 619 consumes the Milky Way. Fly to contested planets, defeat their guardians and extract with your discoveries.', status:'Coming soon'},
  {id:'quantum', name:'Quantum SheeT', role:'Wormhole racing', tagline:'Race your Abyss ship through the wormhole circuit.', preview:'A future six-racer competition across original orbital circuits. Take your Abyss ship through the gates against pilots and AI rivals.', status:'Coming soon'}
];
export const services = [
  ['SheeT Wallet & Rewards', 'View your shared account balance and available reward redemptions through SheeT ID. Wallet linking availability depends on the configured service.'],
  ['SheeT Plus & AI', 'Shared membership and research and learning services are planned. Billing is inactive.'],
  ['$SheeT', 'SHEET launched on Base. View the official contract and on-chain audit; cryptocurrency payments remain disabled.']
];

export function educationLauncher(portalOrigin, educationOrigin) {
  const permitted = ['https://www.sheethole.net', 'https://cheat.sheethole.net', 'https://cheat-staging.sheethole.net'];
  if (!permitted.includes(educationOrigin)) throw new Error('Unknown education origin');
  if (new URL(portalOrigin).origin === educationOrigin) throw new Error('Portal cannot launch itself');
  return educationOrigin + '/';
}

export function productLauncher(product, origin) {
  if (!origin) return null;
  if (!['onda','abyss'].includes(product) || !['https://' + product + '.sheethole.net', 'https://' + product + '-staging.sheethole.net'].includes(origin)) throw new Error('Unexpected product destination');
  return origin + '/';
}

