export function directoryTypes(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  const columns = header.split('|');
  const symbol = columns.indexOf('Symbol') >= 0 ? columns.indexOf('Symbol') : columns.indexOf('ACT Symbol');
  const name = columns.indexOf('Security Name');
  const etf = columns.indexOf('ETF');
  const test = columns.indexOf('Test Issue');
  if ([symbol, name, etf, test].includes(-1)) throw new Error('Unexpected security directory format.');
  const entries = new Map();
  for (const line of lines) {
    const fields = line.split('|');
    if (fields[test] !== 'N' || !fields[symbol] || !fields[name]) continue;
    const title = fields[name];
    const type = fields[etf] === 'Y' ? 'etf' :
      /\bwarrants?\b/i.test(title) ? 'warrant' :
      /\bpreferred\b/i.test(title) ? 'preferred' :
      /\bcommon (stock|shares)\b|\bordinary shares\b/i.test(title) ? 'common' : 'other';
    entries.set(fields[symbol], type);
  }
  return entries;
}

export async function stockDirectory() {
  const names = ['nasdaqlisted', 'otherlisted'];
  const files = await Promise.all(names.map(async name => {
    const response = await fetch('https://www.nasdaqtrader.com/dynamic/SymDir/' + name + '.txt',
      { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error('Security directory returned HTTP ' + response.status);
    return directoryTypes(await response.text());
  }));
  return new Map(files.flatMap(entries => [...entries]));
}
