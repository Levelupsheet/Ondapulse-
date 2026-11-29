const sections = [
  ['Home', 'pulse.html', '◉'], ['Markets', 'dashboard.html', '◈'],
  ['Discover', 'dashboard.html#radar', '↑'], ['Watchlists', 'dashboard.html#watch', '☆'],
  ['Portfolio', 'portfolio.html', '▤'], ['Money', 'cash-flow.html', '≋'],
  ['Financial Health', 'health.html', '♡'], ['Intelligence', 'intelligence.html', '◇'],
  ['Alerts', 'dashboard.html#alerts', '♧'], ['Settings', 'account.html', '⚙']
];

function link([label, href, icon], current) {
  return `<a href="./${href}" data-onda-route${href === current ? ' aria-current="page"' : ''}><span aria-hidden="true">${icon}</span><span>${label}</span></a>`;
}

export function desktopNavigation(current) {
  return `<nav class="app-desktop-nav" aria-label="Primary navigation">${sections.map(section => link(section,current)).join('')}</nav>`;
}

export function mobileNavigation(current) {
  const primary = ['Home', 'Markets', 'Discover', 'Portfolio'];
  return `<nav class="app-mobile-nav" aria-label="Primary navigation">
    ${sections.filter(([label]) => primary.includes(label)).map(section => link(section,current)).join('')}
    <details><summary><span aria-hidden="true">⋯</span><span>More</span></summary>
    <div>${sections.filter(([label]) => !primary.includes(label)).map(section => link(section,current)).join('')}</div></details>
  </nav>`;
}
