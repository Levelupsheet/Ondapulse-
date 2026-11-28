import { payoff, utilization } from './calculator.js';

const byId = id => document.getElementById(id);
const scoreForm = byId('score-form');
const termsForm = byId('terms-form');
const state = byId('health-status');
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = cents => usd.format(Number(cents) / 100);
let current;

function cents(value) {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(value)) throw new Error('Use a nonnegative amount with at most two decimal places.');
  const [whole, fraction = ''] = value.split('.');
  return (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))).toString();
}
function row(parent, content) {
  const line = document.createElement('p');
  line.textContent = content;
  parent.append(line);
}
async function api(path = '', body) {
  const response = await fetch('./api/health-finance' + path, {
    ...(body ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12000)
  });
  if (response.status === 401) byId('health-sign-in').hidden = false;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}
function fillTerms() {
  const terms = current.debts.find(debt => debt.id === termsForm.elements.id.value)?.terms;
  const fields = termsForm.elements;
  fields.kind.value = terms?.kind ?? 'card';
  fields.apr.value = terms ? terms.apr_bps / 100 : '';
  fields.minimum.value = terms ? Number(terms.minimum_cents) / 100 : '';
  fields.limit.value = terms?.limit_cents ? Number(terms.limit_cents) / 100 : '';
  fields.dueDay.value = terms?.due_day ?? '';
  updateLimit();
}
function updateLimit() {
  const hidden = termsForm.elements.kind.value !== 'card';
  byId('limit-field').hidden = hidden;
  termsForm.elements.limit.disabled = hidden;
}
function estimates() {
  const report = byId('payoff');
  report.replaceChildren();
  const dti = byId('dti');
  dti.textContent = '';
  const debts = current.debts.filter(debt => BigInt(debt.cents) > 0n);
  if (!debts.length || debts.some(debt => !debt.terms)) {
    row(report, 'Set terms on every debt with an outstanding balance to compare plans.');
    return;
  }
  try {
    const extra = cents(byId('extra').value);
    const income = byId('income').value;
    if (income && BigInt(cents(income)) > 0n) {
      const minimums = debts.reduce((sum, debt) => sum + BigInt(debt.terms.minimum_cents), 0n);
      dti.textContent = 'Tracked debt payments / gross income ' + Number(minimums * 10000n / BigInt(cents(income))) / 100 + '%';
    }
    for (const strategy of ['snowball', 'avalanche']) {
      const estimate = payoff(debts, strategy, extra);
      const label = strategy === 'snowball' ? 'Snowball' : 'Avalanche';
      if (!estimate) {
        row(report, label + ' · No payoff within the 50-year simulation.');
        continue;
      }
      const base = payoff(debts, strategy);
      const date = new Date();
      date.setUTCDate(1);
      date.setUTCMonth(date.getUTCMonth() + estimate.months);
      row(report, label + ' · ' + estimate.months + ' months · ' + date.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }) +
        ' · Estimated interest ' + money(estimate.interest) +
        (base ? ' · Estimated interest saved ' + money(BigInt(base.interest) - BigInt(estimate.interest)) : ''));
    }
  } catch (error) { row(report, error.message); }
}
async function load() {
  current = await api();
  const scores = byId('scores');
  const debts = byId('debts');
  scores.replaceChildren();
  debts.replaceChildren();
  const modelName = { fico: 'FICO', vantagescore: 'VantageScore' };
  for (const score of current.scores) row(scores, [score.date, score.bureau, modelName[score.model], score.version, score.score, 'Manual'].join(' · '));
  if (!current.scores.length) row(scores, 'No credit scores recorded.');
  const total = utilization(current.debts);
  byId('utilization').textContent = total === null ? 'Utilization unavailable until a card limit is recorded.' :
    'Utilization across cards with recorded limits · ' + total.toFixed(2) + '%';
  for (const debt of current.debts) {
    const terms = debt.terms;
    const rate = utilization([debt]);
    row(debts, debt.name + ' · ' + money(debt.cents) + ' as of ' + debt.date +
      (terms ? ' · ' + terms.apr_bps / 100 + '% APR · Minimum ' + money(terms.minimum_cents) +
      (terms.due_day ? ' · Due day ' + terms.due_day : '') + (rate === null ? '' : ' · ' + rate.toFixed(2) + '% utilization') : ' · Terms not recorded'));
  }
  termsForm.hidden = !current.debts.length;
  const selected = termsForm.elements.id.value;
  termsForm.elements.id.replaceChildren(...current.debts.map(debt => new Option(debt.name, debt.id)));
  if (current.debts.some(debt => debt.id === selected)) termsForm.elements.id.value = selected;
  fillTerms();
  estimates();
  byId('health-content').hidden = false;
  state.textContent = '';
}
function save(form, path, read) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await api(path, read(Object.fromEntries(new FormData(form))));
      await load();
      state.textContent = 'Saved.';
    } catch (error) { state.textContent = error.message; }
    finally { button.disabled = false; }
  });
}
scoreForm.elements.date.value = new Date().toISOString().slice(0, 10);
termsForm.elements.id.addEventListener('change', fillTerms);
termsForm.elements.kind.addEventListener('change', updateLimit);
for (const id of ['extra','income']) byId(id).addEventListener('input', estimates);
save(scoreForm, '/scores', fields => ({ ...fields, score: Number(fields.score) }));
save(termsForm, '/debts', fields => ({ id: fields.id, kind: fields.kind, aprBps: Number(cents(fields.apr)),
  minimumCents: cents(fields.minimum), limitCents: fields.limit ? cents(fields.limit) : null,
  dueDay: fields.dueDay ? Number(fields.dueDay) : null }));
load().catch(error => { state.textContent = error.message; });
