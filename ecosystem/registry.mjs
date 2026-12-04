export const products = [
  { id:'onda', preview:'Explore stock and crypto research, watchlists and financial health in your private workspace.', name:'OndaSheeT', role:'Financial intelligence', tagline:'Stay ahead of the market.', action:'Launch Experience', status:'In development' },
  { id:'cheat', preview:'Practice certification questions, train for technical interviews and progress through fantasy battles.', name:'CheaTSheeT', role:'Learning and career development', tagline:'Knowledge is your weapon.', action:'Launch Experience' },
  { id:'abyss', preview:'Fly the six-stage guest campaign. Guest high scores stay on your device.', name:'SheeTy Abyss', role:'Arcade gaming', tagline:'Enter the abyss. Defy gravity. Survive.', action:'Play Game', status:'Launch awaiting deployment' },
  { id:'gaming', preview:'Browse Warzone, Apex Legends and Battlefield highlights in Creator Corner.', name:'SheeT Gaming', role:'Creator Corner', tagline:'Clutch moments. Insane plays. Unfiltered gaming.', action:'Explore highlights' }
];
export const services = [
  ['SheeT ID', 'Google sign-in links your OndaSheeT, CheaTSheeT and Abyss sessions through SheeT ID. Private data stays in each app.'],
  ['SheeT Wallet', 'Optional ecosystem wallet linking is planned. This portal does not request signatures.'],
  ['SheeT Rewards', 'Nontransferable SheeT Points and a redemption catalog are planned.'],
  ['SheeT Plus', 'Shared membership is planned. Billing is inactive.'],
  ['SheeT AI', 'Shared research and learning services are planned.'],
  ['$SHEET', 'Proposed token under evaluation. No token issuance or conversion of points is available.']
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
