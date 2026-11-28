const address = /^0x(?!0{40}$)[0-9a-f]{40}$/i;
const amount = /^[1-9]\d{0,77}$/;
const chains = new Set(['1', '8453', '42161', '10', '137']);

export function parseSwap(params) {
  const chainId = params.get('chainId');
  const sellToken = params.get('sellToken')?.toLowerCase();
  const buyToken = params.get('buyToken')?.toLowerCase();
  const sellAmount = params.get('sellAmount');
  if (!chains.has(chainId) || !address.test(sellToken ?? '') || !address.test(buyToken ?? '') ||
    sellToken === buyToken || !amount.test(sellAmount ?? '') || BigInt(sellAmount) >= 2n ** 256n) return null;
  return { chainId, sellToken, buyToken, sellAmount };
}

export async function reserveQuote(pool, subject) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const [scope, limit] of [['global', 250], ['user:' + subject, 25]]) {
      const { rowCount } = await client.query(
        `INSERT INTO quote_daily_usage(day,scope,requests)
         VALUES ((now() AT TIME ZONE 'UTC')::date,$1,1) ON CONFLICT(day,scope)
         DO UPDATE SET requests=quote_daily_usage.requests+1 WHERE quote_daily_usage.requests < $2 RETURNING requests`,
        [scope, limit]
      );
      if (!rowCount) {
        await client.query('ROLLBACK');
        return false;
      }
    }
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function getSwapPrice(input, apiKey) {
  const params = new URLSearchParams(input);
  const response = await fetch('https://api.0x.org/swap/allowance-holder/price?' + params, {
    headers: { '0x-api-key': apiKey, '0x-version': 'v2' },
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error('Swap provider returned HTTP ' + response.status);
  const quote = await response.json();
  if (!quote.liquidityAvailable || !amount.test(quote.buyAmount ?? '')) return { liquidityAvailable: false };
  return { liquidityAvailable: true, buyAmount: quote.buyAmount, sellAmount: input.sellAmount, retrievedAt: new Date().toISOString() };
}
