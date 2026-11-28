const registrations = new Set(['S-1', 'S-1/A', 'F-1', 'F-1/A', 'EFFECT', '424B4']);

export function radarEvents(snapshot) {
  const assets = new Map(snapshot.assets.map(asset => [asset.id, asset]));
  const filings = snapshot.filings.filter(item => registrations.has(item.form)).map(item => ({
    assetId: item.assetId, symbol: item.symbol, name: assets.get(item.assetId)?.name,
    date: item.date, form: item.form, title: item.title, url: item.url,
    source: 'SEC EDGAR', status: 'Filing observed; listing date unverified'
  }));
  return {
    generatedAt: snapshot.generatedAt,
    filings,
    observedListings: snapshot.assets.filter(asset => asset.market === 'stock' && asset.firstSeen)
      .sort((a, b) => b.firstSeen - a.firstSeen).map(({ id, symbol, exchange, firstSeen }) => ({ id, symbol, exchange, firstSeen })),
    coverage: { verifiedUpcomingListings: false, verifiedPreDex: false }
  };
}
