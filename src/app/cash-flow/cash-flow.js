const byId = id => document.getElementById(id);
const month = byId('cash-month');
const form = byId('cash-entry');
const importForm = byId('cash-import');
const status = byId('cash-status');
const format = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
let requestId;
let reportVersion = 0;
const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(value => String(value).padStart(2,'0')).join('-');
month.value = today.slice(0, 7);
form.elements.date.value = today;

function money(cents) {
  const value = BigInt(cents);
  const amount = value < 0n ? -value : value;
  return (value < 0n ? '−' : '') + format.formatToParts(amount / 100n)
    .map(part => part.type === 'fraction' ? String(amount % 100n).padStart(2,'0') : part.value).join('');
}
function row(parent, value) {
  const paragraph = document.createElement('p');
  paragraph.textContent = value;
  parent.append(paragraph);
}
async function request(path, options) {
  const response = await fetch('./api/finance/cash-flow' + path, { ...options, signal: AbortSignal.timeout(12000) });
  if (response.status === 401) byId('cash-login').hidden = false;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}
function destinationState() {
  const transfer = form.elements.kind.value === 'transfer';
  byId('cash-destination').hidden = !transfer;
  form.elements.destination.disabled = !transfer;
  for (const option of form.elements.destination.options) option.disabled = option.value === form.elements.account.value;
  if (form.elements.destination.selectedOptions[0]?.disabled) form.elements.destination.value = '';
}
async function load() {
  const version = ++reportVersion;
  const data = await request('?' + new URLSearchParams({ month: month.value }));
  if (version !== reportVersion) return;
  byId('cash-totals').textContent = 'Income ' + money(data.income) + ' · Expenses ' + money(data.expenses) + ' · Net ' + money(data.net);
  const categories = byId('cash-categories');
  const transactions = byId('cash-transactions');
  categories.replaceChildren();
  transactions.replaceChildren();
  for (const category of data.categories) row(categories, category.category + ' · ' + money(category.cents));
  const names = new Map(data.accounts.map(account => [account.id, account.name]));
  for (const entry of data.transactions) {
    row(transactions, [entry.occurred_on, entry.kind, money(entry.cents),
      names.get(entry.account_id) + (entry.destination_id ? ' → ' + names.get(entry.destination_id) : ''),
      entry.category, entry.memo].filter(Boolean).join(' · '));
    if (entry.kind === 'transfer') continue;
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Edit category';
    const edit = document.createElement('form');
    edit.className = 'top-actions';
    const label = document.createElement('label');
    label.textContent = 'Category ';
    const field = document.createElement('input');
    field.value = entry.category;
    field.maxLength = 40;
    field.placeholder = 'Clear to restore original';
    const button = document.createElement('button');
    button.textContent = 'Save category';
    label.append(field);
    edit.append(label,button);
    edit.addEventListener('submit', async event => {
      event.preventDefault();
      button.disabled = true;
      try {
        await request('', { method:'PATCH', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({ id:entry.id, category:field.value.trim() }) });
        await load();
        status.textContent = 'Category updated.';
        status.tabIndex = -1;
        status.focus();
      } catch (error) { showError(error); }
      finally { button.disabled = false; }
    });
    details.append(summary,edit);
    transactions.append(details);
  }
  if (!data.transaction_count) row(transactions, 'No transactions recorded for this month.');
  if (data.transaction_count > 100) row(transactions, 'Showing 100 of ' + data.transaction_count + ' transactions.');
  for (const key of ['account','destination']) {
    const selection = form.elements[key].value;
    form.elements[key].replaceChildren(new Option('Choose account',''), ...data.accounts.map(account => new Option(account.name, account.id)));
    if (names.has(selection)) form.elements[key].value = selection;
  }
  destinationState();
  const accountIds = byId('cash-account-ids');
  accountIds.replaceChildren();
  for (const account of data.accounts) row(accountIds, account.name + ' · ' + account.id);
  form.hidden = !data.accounts.length;
  importForm.hidden = !data.accounts.length;
  byId('cash-content').hidden = false;
  status.textContent = '';
}
const showError = error => { status.textContent = error.message; };
month.addEventListener('change', () => { if (month.value) load().catch(showError); });
form.addEventListener('input', () => { requestId = undefined; });
for (const key of ['kind','account']) form.elements[key].addEventListener('change', destinationState);
form.addEventListener('submit', async event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  requestId ??= crypto.randomUUID();
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    await request('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...fields,id:requestId }) });
    requestId = undefined;
    month.value = fields.date.slice(0,7);
    form.elements.amount.value = '';
    form.elements.memo.value = '';
    await load();
    status.textContent = 'Transaction recorded.';
  } catch (error) { showError(error); }
  finally { button.disabled = false; }
});
importForm.addEventListener('submit', async event => {
  event.preventDefault();
  const file = importForm.elements.file.files[0];
  if (!file || file.size > 128000) {
    showError(new Error('Choose a CSV file no larger than 128 KB.'));
    return;
  }
  const button = importForm.querySelector('button');
  button.disabled = true;
  try {
    const data = await request('/import', { method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ csv:await file.text() }) });
    importForm.reset();
    await load();
    status.textContent = data.created + ' imported · ' + data.existing + ' already present';
  } catch (error) { showError(error); }
  finally { button.disabled = false; }
});
load().catch(showError);
