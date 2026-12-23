// All pages use the same ordinary links, even if WebGL or JavaScript is unavailable.
const routes = [
  ['/quantum', 'Race'],
  ['/gaming.html', 'Watch'],
  ['/rewards.html#leaderboard', 'Leaderboard'],
  ['/rewards.html', 'Rewards'],
  ['/sweepstakes.html', 'Giveaway']
];

export function navigation(html, page, abyss) {
  const home = page === 'index.html';
  const nav = [[abyss || '/#destination-abyss', 'Play'], ...routes]
    .map(([path, name]) => {
      const current = path === '/' + page ? ' aria-current="page"' : '';
      const pilot = name === 'Play' ? ' data-play-abyss' : '';
      return `<a href="${path}"${current}${pilot}>${name}</a>`;
    }).join('');
  const brand = `<a class="brand" href="${home ? '/#universe' : '/#return'}" aria-label="SheeTy Universe"><img class="universe-emblem" src="/universe-icon.svg" width="44" height="44" alt="">SheeTy <b>Universe</b></a>`;
  const account = home
    ? '<button class="login-button" id="login-open" type="button" aria-haspopup="dialog">Log in <span aria-hidden="true">↗</span></button>'
    : '<a class="su-account" href="/#account">SheeT ID ↗</a>';
  const header = `<header class="su-header">${brand}<nav aria-label="Main navigation">${nav}</nav>${account}</header>`;
  const result = html.includes('<header')
    ? html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/, header)
    : html.replace('<main>', header + '<main>');
  if (home || result.includes('class="su-other"')) return result;
  return result.replace('</body>', `<nav class="su-other" aria-label="Account and site links">
    <a href="/#universe">Explore the Universe</a><a href="/#account">Account</a>
    <a href="/pay.html">SheeTy Pay</a><a href="/sweepstakes.html#my-entries">My entries</a>
    <a href="/privacy.html">Giveaway privacy</a>
  </nav></body>`);
}
