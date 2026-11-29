const key = 'ondapulse.theme';
const root = document.documentElement;
const preference = matchMedia('(prefers-color-scheme: light)');
const toggle = document.querySelector('#theme-choice');
let choice = 'system';
try {
  const stored = localStorage.getItem(key);
  if (['system','light','dark'].includes(stored)) choice = stored;
} catch { /* Theme still follows the system when storage is unavailable. */ }

function applyTheme() {
  root.dataset.theme = choice === 'system' ? (preference.matches ? 'light' : 'dark') : choice;
  if (toggle) toggle.value = choice;
}
applyTheme();
preference.addEventListener('change', applyTheme);
toggle?.addEventListener('change', () => {
  choice = toggle.value;
  try { localStorage.setItem(key, choice); } catch { /* Apply for this page. */ }
  applyTheme();
});

function highlight() {
  const page = location.pathname.split('/').pop();
  const hash = location.hash;
  const dashboard = page === 'dashboard.html' || page === 'dashboard';
  for (const anchor of document.querySelectorAll('[data-onda-route]')) {
    const target = new URL(anchor.href);
    const matches = dashboard ? target.pathname.endsWith('/dashboard.html') &&
      (['#radar','#watch','#alerts'].includes(hash) ? target.hash === hash : !target.hash)
      : target.pathname === location.pathname;
    if (matches) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  }
}
highlight();
addEventListener('hashchange', highlight);
addEventListener('pageshow', highlight);
