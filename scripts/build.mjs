import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

import { desktopNavigation, mobileNavigation, mobileHeader } from './navigation.mjs';

const files = {
  'onda-icon.svg': 'app/coming-soon/onda-icon.svg',
  'history-replay.js': 'app/coming-soon/history-replay.js',
  'coming-soon.html': 'app/coming-soon/page.html',
  'shell.js': 'app/shell.js',
  'health.html': 'app/health/page.html',
  'health.js': 'app/health/health.js',
  'calculator.js': 'app/health/calculator.js',
  'intelligence.html': 'app/intelligence/page.html',
  'onda-scan.js': 'app/intelligence/scan.js',
  'intelligence.js': 'app/intelligence/intelligence.js',
  'cash-flow.html': 'app/cash-flow/page.html',
  'cash-flow.js': 'app/cash-flow/cash-flow.js',
  'pulse.html': 'app/pulse/page.html',
  'pulse-period.js': 'app/pulse/period.js',
  'pulse.js': 'app/pulse/pulse.js',
  'pulse.css': 'app/pulse/pulse.css',
  'index.html': 'app/start/page.html',
  'start.html': 'app/start/page.html',
  'start.css': 'app/start/start.css',
  'dashboard.html': 'app/dashboard/page.html',
  'app.js': 'app/dashboard/workspace.js',
  'style.css': 'app/globals.css',
  'native.css': 'app/native.css',
  'data.js': 'lib/data.js',
  'score.js': 'lib/score.js',
  'research.js': 'lib/research.js',
  'help.html': 'app/help/page.html',
  'help.js': 'app/help/help.js',
  'membership.html': 'app/membership/page.html',
  'academy.html': 'app/academy/page.html',
  'lessons.js': 'app/academy/lessons.js',
  'academy.js': 'app/academy/academy.js',
  'admin.html': 'app/admin/page.html',
  'admin.js': 'app/admin/admin.js',
  'account.html': 'app/account/page.html',
  'portfolio.html': 'app/account/portfolio/page.html',
  'portfolio.js': 'app/account/portfolio/portfolio.js',
  'investments.html': 'app/account/investments/page.html',
  'investments.js': 'app/account/investments/investments.js',
  'history.html': 'app/account/history/page.html',
  'history.js': 'app/account/history/history.js',
  'account.js': 'app/account/account.js',
  'wallet.css': 'app/account/account.css',
  'wallet.html': 'app/wallet/page.html',
  'wallet.js': 'app/wallet/wallet.js',
  'compare.html': 'app/compare/page.html'
};

const dist = new URL('../dist/', import.meta.url);
await mkdir(dist, { recursive: true });
const appPages = new Set(['dashboard.html','pulse.html','health.html','portfolio.html','cash-flow.html',
  'intelligence.html','account.html','investments.html','history.html','wallet.html','admin.html','academy.html','membership.html','help.html']);
await Promise.all(Object.entries(files).map(async ([output, source]) => {
  const input = new URL('../src/' + source, import.meta.url);
  const destination = new URL(output, dist);
  if (!output.endsWith('.html') || output === 'coming-soon.html') return copyFile(input, destination);
  let html = (await readFile(input, 'utf8')).replace(/width=device-width,\s*initial-scale=1(?!,\s*viewport-fit)/g, 'width=device-width,initial-scale=1,viewport-fit=cover').replace('</head>', '<link rel="icon" type="image/svg+xml" href="/onda-icon.svg"><link rel="stylesheet" href="./native.css"><script type="module" src="/shell.js"></script></head>');
  if (appPages.has(output)) {
    html = html.replace('</body>', mobileNavigation(output) + '</body>');
    html = html.replace(/(<main(?: [^>]*)?>)/, '$1' + mobileHeader());
    if (output === 'dashboard.html') html = html.replace('<!-- app-navigation -->', desktopNavigation(output));
    else html = html.replace(/(<body[^>]*>)/, '$1<aside class="app-rail"><a class="brand" href="/pulse.html">Onda<span>SheeT</span></a>' +
      desktopNavigation(output) + '</aside>').replace(/<body(?: class="([^"]*)")?>/, (_, classes) => '<body class="app-page ' + (classes ?? '') + '">');
  }
  await writeFile(destination, html);
}));
