const form = document.querySelector('#entry');
const status = document.querySelector('#status');
const positions = document.querySelector('#positions');
const records = document.querySelector('#records');
const saveButton = document.querySelector('#save-entry');
const cancelEdit = document.querySelector('#cancel-edit');
let editing;
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function money(cents) {
  if (cents === null) return 'Price unavailable';
  const value = BigInt(cents);
  const absolute = value < 0n ? -value : value;
  return (value < 0n ? '−' : '') + dollars.formatToParts(absolute / 100n)
    .map(part => part.type === 'fraction' ? String(absolute % 100n).padStart(2, '0') : part.value).join('');
}

function line(parent, text) {
  const element = document.createElement('p');
  element.textContent = text;
  parent.append(element);
}

async function request(options) {
  const response = await fetch('./api/investments', { ...options, signal: AbortSignal.timeout(12_000) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

async function load() {
  const data = await request();
  positions.replaceChildren();
  records.replaceChildren();
  for (const item of data.open) line(positions, item.id + ' · ' + item.quantity + ' · Basis ' + money(item.basisCents));
  if (!data.open.length) line(positions, 'No open investments recorded.');
  for (const item of data.history) {
    const section = document.createElement('section');
    line(section, [item.date, item.id, item.side, item.quantity, 'Gross ' + money(String(Math.round(Number(item.amount) * 100)))].join(' · '));
    if (item.side === 'sell') {
      line(section, 'Net proceeds ' + money(item.proceedsCents) + ' · Realized result ' + money(item.realizedCents));
      for (const lot of item.acquired) line(section, 'Acquired ' + lot.date + ' · ' + lot.quantity + ' · Basis ' + money(lot.basisCents));
      line(section, 'If held ' + money(item.heldCents));
      if (item.heldCents !== null) {
        line(section, 'Cached unit price $' + item.latestPrice + ' · Difference from net proceeds ' + money(item.differenceCents));
        if (item.hypotheticalReturnBasisPoints !== null) {
          const points = BigInt(item.hypotheticalReturnBasisPoints);
          const absolute = points < 0n ? -points : points;
          line(section, 'Hypothetical return on basis ' + (points < 0n ? '−' : '') + absolute / 100n +
            '.' + String(absolute % 100n).padStart(2, '0') + '%');
        }
      }
    }
    if (item.side === 'transfer_out') line(section, 'Transferred cost basis ' + money(item.basisCents));
    const correct = document.createElement('button');
    correct.type = 'button';
    correct.textContent = 'Correct transaction';
    correct.addEventListener('click', () => {
      for (const field of ['id', 'side', 'date', 'quantity', 'amount', 'fee']) form.elements[field].value = item[field];
      editing = { transactionId: item.transactionId, revision: item.revision };
      form.elements.side.dispatchEvent(new Event('change'));
      cancelEdit.hidden = false;
      saveButton.textContent = 'Save correction';
      form.elements.id.focus();
    });
    section.append(correct);
    records.append(section);
  }
  if (!data.history.length) line(records, 'No transactions recorded.');
  status.textContent = data.snapshotAt ? 'Market snapshot collected ' + new Date(data.snapshotAt).toLocaleString() : 'Market snapshot unavailable.';
  document.querySelector('#editor').hidden = false;
}

let requestId;
function resetForm() {
  editing = undefined;
  requestId = undefined;
  form.reset();
  form.elements.side.dispatchEvent(new Event('change'));
  cancelEdit.hidden = true;
  saveButton.textContent = 'Record transaction';
}
cancelEdit.addEventListener('click', resetForm);
form.addEventListener('input', () => { requestId = undefined; });
form.elements.side.addEventListener('change', () => {
  const side = form.elements.side.value;
  const dividend = side === 'dividend';
  const transfer = side.startsWith('transfer_');
  const outgoing = side === 'transfer_out';
  document.querySelector('#amount-label').textContent = side === 'transfer_in' ? 'Total transferred cost basis in USD' : 'Gross amount in USD';
  form.elements.amount.disabled = outgoing;
  form.elements.amount.closest('label').hidden = outgoing;
  form.elements.fee.disabled = transfer;
  form.elements.fee.closest('label').hidden = transfer;
  form.elements.quantity.disabled = dividend;
  form.elements.quantity.closest('label').hidden = dividend;
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = { amount: '0', fee: '0', ...Object.fromEntries(new FormData(form)) };
  requestId ??= crypto.randomUUID();
  const correction = editing;
  saveButton.disabled = true;
  try {
    await request({ method: correction ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...fields, ...(correction ?? { requestId }) }) });
    resetForm();
    await load();
    status.textContent = (correction ? 'Correction saved. ' : 'Transaction recorded. ') + status.textContent;
  } catch (error) { status.textContent = error.message; }
  finally { saveButton.disabled = false; }
});
load().catch(error => { status.textContent = error.message; });
