const byId = id => document.getElementById(id);
const status = byId('feed-status');
const filters = [byId('feed-filter'), byId('feed-category'), byId('feed-asset')];
let items = [];

function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

async function request(payload) {
  const response = await fetch('./api/intelligence', {
    ...(payload ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {}),
    signal: AbortSignal.timeout(12000)
  });
  if (response.status === 401) byId('feed-login').hidden = false;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function render() {
  const [mode, category, asset] = filters.map(control => control.value);
  const term = asset.trim().toLowerCase();
  const list = byId('feed-events');
  list.replaceChildren();
  for (const item of items) {
    if ((mode === 'watch' && !item.watched) || (mode === 'saved' && !item.saved) ||
        (mode === 'unread' && item.read) || (category !== 'all' && item.type !== category) ||
        (term && !item.assetId?.toLowerCase().includes(term) && !item.title.toLowerCase().includes(term))) continue;
    const card = node('section', '');
    const date = item.type === 'filing' ? item.time : new Date(item.time).toLocaleString();
    card.append(node('h2', item.title), node('p', item.source + ' · ' + date + (item.watched ? ' · Watchlist' : '')));
    if (item.detail) card.append(node('p', item.detail));
    if (item.sourceUrl?.startsWith('https://www.sec.gov/')) {
      const link = node('a', 'Open original filing');
      link.href = item.sourceUrl;
      card.append(link);
    }
    const actions = node('div', '');
    actions.className = 'top-actions';
    for (const [key, description] of [['read', item.read ? 'Mark unread' : 'Mark read'], ['saved', item.saved ? 'Unsave' : 'Save']]) {
      const button = node('button', description);
      button.type = 'button';
      button.addEventListener('click', async () => {
        for (const control of actions.children) control.disabled = true;
        const update = { id: item.id, read: item.read, saved: item.saved, [key]: !item[key] };
        try {
          await request(update);
          Object.assign(item, update);
          render();
          filters[0].focus();
        } catch (error) {
          status.textContent = error.message;
          for (const control of actions.children) control.disabled = false;
        }
      });
      actions.append(button);
    }
    card.append(actions);
    list.append(card);
  }
  if (!list.childElementCount) list.append(node('p', 'No cached events match these filters.'));
}

for (const control of filters) control.addEventListener('input', render);
request().then(data => {
  items = data.items;
  status.textContent = data.generatedAt ? 'Market snapshot collected ' + new Date(data.generatedAt).toLocaleString()
    : 'Market snapshot unavailable. Previously recorded price alerts may still appear.';
  byId('feed').hidden = false;
  render();
}).catch(error => { status.textContent = error.message; });
