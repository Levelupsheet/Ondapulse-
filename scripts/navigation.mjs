const primary = [
  ['Home', 'pulse.html', 'home'], ['Intelligence', 'intelligence.html', 'intelligence'],
  ['Portfolio', 'portfolio.html', 'portfolio'], ['Finances', 'cash-flow.html', 'finances'],
  ['Alerts', 'dashboard.html#alerts', 'alerts']
];
const secondary = [
  ['Market workspace', 'dashboard.html', 'markets'], ['Watchlist', 'dashboard.html#watch', 'watch'],
  ['Financial health', 'health.html', 'health'], ['Settings', 'account.html', 'settings']
];

const shapes = {
  home:'<path d="M3 10.5 12 3l9 7.5V21H15v-7H9v7H3z"/>',
  intelligence:'<path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="5"/><path d="m5 5 3 3m8 8 3 3M19 5l-3 3m-8 8-3 3"/>',
  portfolio:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-9 0v3"/>',
  finances:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-14 5h4"/>',
  alerts:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
  markets:'<path d="M3 18 9 12l4 4 8-10m-6 0h6v6"/>',
  watch:'<path d="m12 3 2.7 5.5 6.3.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.4l6.3-.9z"/>',
  health:'<path d="M12 21 4 13a5 5 0 0 1 8-6 5 5 0 0 1 8 6z"/><path d="M5 12h4l2-3 2 6 2-3h4"/>',
  settings:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'
};
export function navIcon(name) { return `<svg class="nav-icon" width="23" height="23" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`; }
export function mobileHeader() {
  return `<header class="native-app-header"><a class="native-brand" href="./pulse.html"><span class="native-mark" aria-hidden="true">∿</span> Onda<span>SheeT</span></a><div><a href="./dashboard.html" aria-label="Markets" title="Markets">${navIcon('markets')}</a><a href="./dashboard.html#watch" aria-label="Watchlist" title="Watchlist">${navIcon('watch')}</a><a href="./account.html" aria-label="Account" title="Account">${navIcon('settings')}</a></div></header>`;
}
function link([label, href, icon], current) {
  return `<a href="./${href}" data-onda-route${href === current ? ' aria-current="page"' : ''}>${navIcon(icon)}<span>${label}</span></a>`;
}

function navigation(variant, current) {
  return `<nav class="app-${variant}-nav" aria-label="Primary navigation">${primary.map(section => link(section, current)).join('')}</nav>`;
}

export function desktopNavigation(current) {
  return navigation('desktop', current) + '<nav class="app-desktop-nav" aria-label="Tools">' +
    secondary.map(section => link(section, current)).join('') + '</nav>';
}

export function mobileNavigation(current) {
  return navigation('mobile', current);
}
