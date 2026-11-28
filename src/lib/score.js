export const scoreVersion = 'market-evidence-v1';
const score = value => Math.round(Math.min(100, Math.max(0, value)));

export function scoreAsset(asset, evidence = {}) {
  const turnover = Number.isFinite(asset.volume) && asset.volume >= 0
    ? asset.market === 'stock' ? (asset.price > 0 ? asset.volume * asset.price : null) : asset.volume
    : null;
  const liquidityBase = asset.market === 'stock' ? turnover : asset.liquidity ?? null;
  const momentum = Number.isFinite(asset.change) ? score(50 + asset.change * 2) : null;
  const liquidity = Number.isFinite(liquidityBase) && liquidityBase >= 0
    ? score(Math.log10(1 + liquidityBase) * 12.5) : null;
  const filings = evidence.filingForms?.length ?? 0;
  const offering = evidence.offeringForms?.length ?? 0;
  const shareGrowth = asset.shareHistory?.current > asset.shareHistory?.previous;
  const confidence = score([asset.price > 0, Number.isFinite(asset.change), turnover !== null,
    liquidity !== null, Boolean(asset.market === 'stock' ? asset.shareHistory : asset.address)].filter(Boolean).length * 20);
  const hasRiskEvidence = asset.market === 'stock' ? Boolean(filings || asset.shareHistory) : liquidity !== null;
  return {
    version: scoreVersion,
    opportunity: momentum === null || liquidity === null ? null : score(momentum * 0.55 + liquidity * 0.45),
    momentum, liquidity,
    fundamentals: null,
    longTerm: null,
    catalyst: filings ? score(20 * filings) : null,
    risk: hasRiskEvidence ? Math.max(shareGrowth ? 65 : 0, offering ? 45 : 0,
      asset.market === 'crypto' && asset.liquidity < 50_000 ? 60 : 0) : null,
    confidence
  };
}
