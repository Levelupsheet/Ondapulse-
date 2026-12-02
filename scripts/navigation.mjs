const primary = [
  ['Home', 'pulse.html', '◉'], ['Intelligence', 'intelligence.html', '◇'],
  ['Portfolio', 'portfolio.html', '▤'], ['Finances', 'cash-flow.html', '≋'],
  ['Alerts', 'dashboard.html#alerts', '♧']
];
const secondary = [
  ['Market workspace', 'dashboard.html', '◈'], ['Watchlist', 'dashboard.html#watch', '☆'],
  ['Financial health', 'health.html', '♡'], ['Settings', 'account.html', '⚙']
];

function link([label, href, icon], current) {
  return `<a href="./${href}" data-onda-route${href === current ? ' aria-current="page"' : ''}><span aria-hidden="true">${icon}</span><span>${label}</span></a>`;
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
