import { signals } from './data.js';

export function researchEvidence(asset, filings) {
  const records = filings.filter(filing => filing.assetId === asset.id).slice(0, 8);
  const offering = records.filter(filing => filing.category === 'Offering' || filing.category === 'Registration');
  const flags = signals(asset);
  const shareHistory = asset.shareHistory;
  if (shareHistory?.current > shareHistory?.previous) flags.push('Reported common shares outstanding increased between the latest two observations.');
  return {
    flags,
    shareHistory,
    filingForms: records.map(({ form, date }) => ({ form, date })),
    checks: asset.market === 'stock' ? [
      'Read the latest annual and quarterly reports and compare cash, debt, and operating cash flow.',
      offering.length
        ? 'Review the listed registration and offering documents for issuance terms, warrants, and changes in shares outstanding.'
        : 'Check recent filings for new issuance, warrants, convertibles, and changes in shares outstanding.',
      'Verify the listing date and trading venue with the exchange.'
    ] : [
      'Verify the contract address, pool age, and liquidity across available venues.',
      'Review holder concentration, token permissions, and liquidity controls before using the pool.'
    ],
    offeringForms: offering.map(({ form, date }) => ({ form, date }))
  };
}
