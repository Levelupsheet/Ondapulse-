export function payoff(debts, strategy, extraCents = '0', maxMonths = 600) {
  const balances = debts.map(debt => ({ ...debt, outstanding: BigInt(debt.cents), minimum: BigInt(debt.terms.minimum_cents) }));
  const budget = balances.reduce((total, debt) => total + debt.minimum, BigInt(extraCents));
  let interest = 0n;
  for (let months = 0; months <= maxMonths; months++) {
    const active = balances.filter(debt => debt.outstanding > 0n);
    if (!active.length) return { months, interest: interest.toString() };
    if (months === maxMonths || budget <= 0n) break;
    active.sort((a, b) => strategy === 'avalanche' && a.terms.apr_bps !== b.terms.apr_bps
      ? b.terms.apr_bps - a.terms.apr_bps : a.outstanding < b.outstanding ? -1 : a.outstanding > b.outstanding ? 1 : 0);
    let extra = budget;
    for (const debt of active) {
      const charge = (debt.outstanding * BigInt(debt.terms.apr_bps) + 60000n) / 120000n;
      interest += charge;
      debt.outstanding += charge;
      const paid = debt.minimum < debt.outstanding ? debt.minimum : debt.outstanding;
      debt.outstanding -= paid;
      extra -= paid;
    }
    for (const debt of active) {
      const paid = extra < debt.outstanding ? extra : debt.outstanding;
      debt.outstanding -= paid;
      extra -= paid;
      if (extra === 0n) break;
    }
  }
  return null;
}

export function utilization(debts) {
  const cards = debts.filter(debt => debt.terms?.kind === 'card' && debt.terms.limit_cents);
  const limits = cards.reduce((sum, card) => sum + BigInt(card.terms.limit_cents), 0n);
  const balance = cards.reduce((sum, card) => sum + BigInt(card.cents), 0n);
  return limits ? Number(balance * 10000n / limits) / 100 : null;
}
