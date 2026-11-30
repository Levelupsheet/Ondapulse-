export const products = [
  { id: 'onda', name: 'OndaSheeT', role: 'Financial intelligence', status: 'In development', description: 'Track net worth, discover stocks and cryptocurrencies, and review sourced market research.' },
  { id: 'cheat', name: 'Cheat SheeT', role: 'Education & career development', status: 'Available as LevelUp Pro', description: 'Explore certification practice, career training and technical interviews.' },
  { id: 'abyss', name: 'SheeTy Abyss', role: 'Gaming & entertainment', status: 'Guest game in restoration', description: 'Original game recovered. Guest play is under local testing; public access is pending.' }
];

export const services = [
  ['SheeT ID', 'Shared sign-in and verified account linking are planned. Use the existing sign-in for each available product.'],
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
