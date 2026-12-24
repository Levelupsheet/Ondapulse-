// Build-time chrome. The paper is also served at a host that only proxies the document and its CSS.
export function renderPage(page, html, {origin, links}) {
  const hub = page === 'index';
  const root = page === 'whitepaper' ? origin : '';
  const current = key => page === key ? ' aria-current="page"' : '';
  const play = links.abyss
    ? `<a class="play-link" data-play href="${links.abyss}">Play Abyss</a>`
    : '<span aria-disabled="true">Abyss unavailable</span>';
  const header = `<header class="site-header">
  <a class="brand" href="${root}/#${root ? 'return' : 'universe'}"><img class="universe-emblem" src="/universe-icon.svg" alt="" width="44" height="44"> SheeTy <b>Universe</b></a>
  ${hub?'<button id="portal-audio" type="button" aria-label="Sound effects" aria-pressed="false" hidden><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="waves" d="M15 8q4 4 0 8m3-11q7 7 0 14"/><path class="mute" d="m16 10 5 5m0-5-5 5"/></svg><span>Sound off</span></button>':''}
  <nav class="site-nav" aria-label="Main">
    ${hub ? '<a href="#standings">Leaderboard</a>' : play}
    <a href="${root}/gaming.html"${current('gaming')}>Creator Corner</a>
    <a href="${root}/rewards.html"${current('rewards')}>Rewards</a>
  </nav>
  ${page === 'whitepaper'
    ? `<a class="login-button" id="login-open" href="${root}/#account" aria-haspopup="dialog">Log in</a>`
    : '<button class="login-button" id="login-open" type="button" aria-haspopup="dialog">Log in</button>'}
</header>`;
  const footer = `<footer class="site-footer">
  <span class="site-copyright">© 2026 SheeTy Universe. All rights reserved.</span>
  <nav class="site-links" aria-label="Footer">
    <a href="${root}/privacy.html"${current('privacy')}>Privacy</a>
    <a href="${root}/sheet.html"${current('sheet')}>$SheeT</a>
    <a href="${root}/sweepstakes.html#rules">Giveaway rules</a>
  </nav>
${hub ? '<a href="/#entrance" id="replay">Replay entrance ↑</a>' : ''}
</footer>`;
  const callback = page === 'sweepstakes' ? 'giveaway' : page === 'rewards' ? 'rewards' : 'universe';
  const google = links.onda ? `<a class="sheet-central-login" href="${links.onda}api/auth/google?return=${callback}">Continue with Google</a>` : '';
  const account = `<dialog id="login-dialog" aria-labelledby="login-title">
  <form method="dialog"><button aria-label="Close">Close</button></form>
  <p class="kicker">SheeTy Universe</p><h2 id="login-title">Log in</h2>
  <p id="account-status" role="status">Checking your account…</p>
  <section id="account-summary" class="account-summary" hidden aria-label="Account details">
    <div><small>Signed in as</small><strong id="account-name"></strong></div>
    <div><small>SheeT Points</small><strong id="account-balance">—</strong></div>
    <a id="account-rewards-open" href="${root}/rewards.html">View rewards</a>
    <a id="account-winner-alert" class="winner-alert" href="${root}/sweepstakes.html#my-entries" hidden>View your prize claim</a>
  </section>
  <div class="login-options">${google}</div>
  <form id="sheet-signout" method="post" hidden><button class="sheet-signout-button" type="submit">Log out</button><small>Individual app sessions may remain active.</small></form>
</dialog>
`;
  return html.replace('<!--site-header-->',header)
    .replace('<!--site-footer-->',footer + account)
    .replace('<!--site-module-->','<script type="module" src="/community.js"></script>')
    .replaceAll('<!--broker-->',links.onda || '')
    .replaceAll('<!--abyss-->',links.abyss || '');
}
