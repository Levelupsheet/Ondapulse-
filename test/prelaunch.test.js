import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('prelaunch screen is default for public HTML and uses no live figures',async()=>{assert.match(await read('server/service.js'),/ONDA_PUBLIC_WORKSPACE !== 'true'/);assert.match(await read('scripts/build.mjs'),/coming-soon\.html/);const page=await read('src/app/coming-soon/page.html');assert.match(page,/Coming soon/);assert.match(page,/No live market data/);});
test('branded transition replaces scaling and return link requests loading state',async()=>{const js=await read('ecosystem/experience.js');assert.match(js,/showTransit\(/);assert.doesNotMatch(js,/element\.classList\.add\('depart'\)/);assert.match(js,/location.hash==='#return'/);assert.match(await read('deploy/universe/navigation.py'),/#return/);});

test('historical replay compares four assets, reserves cash and preserves sampled losses',async()=>{
 const {symbols,snapshots,values}=await import('../src/app/coming-soon/history-replay.js');
 const frames=values(snapshots);
 assert.deepEqual(symbols,['BTC','ETH','NVDA','MSFT']);
 assert.deepEqual(frames[0].values,[50,50,50,50]);
 assert.equal(frames[1].values[1],50);
 assert.ok(frames[3].values[0]<frames[2].values[0]);
 assert.equal(frames.at(-1).date,'2026-12-04');
 assert.equal(frames.at(-1).values[2],50*138.81/.36);
 assert.equal(frames.at(-1).values[3],50*450/27.72);
 assert.ok(frames.every(f=>f.values.length===4&&f.values.every(v=>Number.isFinite(v)&&v>0)));
});
test('portal sign-out is signed-in only and restricted to trusted origins',async()=>{
 // The account dialog is shared by every page since V1.9: markup in shell.mjs, behaviour in community.js.
 const template=await read('ecosystem/shell.mjs'),js=await read('ecosystem/community.js'),google=await read('server/google.js');
 assert.match(template,/id="sheet-signout" method="post" hidden/);
 assert.match(js,/\$\('sheet-signout'\)\.hidden = !signedIn/);
 assert.match(js,/api\/auth\/logout\?return=universe/);
 // A signed-in player's Play link goes through the game's own hand-off, and the dialog asks even from the entrance.
 assert.match(js,/new URL\('\/api\/sheet\/login',link\.dataset\.guestHref\)/);
 assert.match(js,/refreshAccount\(true\)/);
 assert.match(google,/req.method === 'POST'.*isPortalLogoutOrigin/);
 assert.match(google,/DELETE FROM account_sessions WHERE token_hash/);
 assert.match(google,/cookie\(sessionCookie, '', 0\)/);
});
test('cinematic preview assets are built and allowed by scoped CSP',async()=>{
 assert.match(await read('scripts/build.mjs'),/onda-icon\.svg/);
 assert.match(await read('scripts/build.mjs'),/history-replay\.js/);
 const page=await read('src/app/coming-soon/page.html');
 assert.match(page,/universe-background\.mp4/);
 assert.match(page,/rel="icon"/);
 assert.match(page,/BTC/);assert.match(page,/ETH/);assert.match(page,/NVDA/);assert.match(page,/MSFT/);assert.doesNotMatch(page,/XRP/);
 assert.match(await read('server/service.js'),/previewPage \? "media-src 'self' https:\/\/www.sheethole.net/);
});
test('continuous replay interpolates without changing historical endpoints or hiding losses',async()=>{
 const {snapshots,values,interpolatedFrame}=await import('../src/app/coming-soon/history-replay.js');
 const frames=values(snapshots);
 assert.deepEqual(interpolatedFrame(frames,0).values,[50,50,50,50]);
 const halfway=interpolatedFrame(frames,2.5);
 assert.equal(halfway.sampled,false);
 assert.equal(halfway.values[0],(frames[2].values[0]+frames[3].values[0])/2);
 assert.ok(halfway.values[0]<frames[2].values[0]&&halfway.values[0]>frames[3].values[0]);
 assert.equal(interpolatedFrame(frames,.5).prices[1],null);
 assert.deepEqual(interpolatedFrame(frames,frames.length-1).values,frames.at(-1).values);
 assert.equal(interpolatedFrame(frames,frames.length-1).sampled,true);
 const page=await read('src/app/coming-soon/page.html');
 assert.equal((page.match(/class="feature-demo"/g)||[]).length,6);
 assert.match(page,/remain interface previews/);
 assert.match(page,/interpolated for illustration/);
});
test('market and research presentation uses dated references and critical alert styling',async()=>{
 const page=await read('src/app/coming-soon/page.html');
 assert.doesNotMatch(page,/<i>0[1-6] \/ /);
 for(const symbol of ['BTC','ETH','AMPX','ALGO'])assert.ok(page.includes('data-market-price="'+symbol+'"'));
 assert.match(page,/Risk checklist methodology/);
 assert.doesNotMatch(page,/Velvet|VELVET/);
 assert.match(page,/Q3 revenue/);
 assert.match(page,/ampx-2026x11x03x8kex991/);
 assert.equal((page.match(/<polyline\/>/g)||[]).length,4);
 assert.match(page,/critical-pulse/);
 assert.match(page,/universe-copyright a\{/);
});
test('server ship roll uses weighted randomness and rejects arbitrary ship claims',async()=>{
 const {rollAbyssShip,ABYSS_REROLL_PRICE}=await import('../server/sheet-id.js');
 assert.equal(ABYSS_REROLL_PRICE,50);
 assert.deepEqual(rollAbyssShip((min,max)=>min),{shipNum:1,color:'red'});
 assert.deepEqual(rollAbyssShip((min,max)=>max-1),{shipNum:3,color:'purple'});
 const source=await read('server/sheet-id.js');
 assert.match(source,/FOR UPDATE/);
 assert.match(source,/sheet_abyss_pending_rolls/);
 assert.match(source,/\['roll','confirm'\]/);
 assert.match(source,/rerollsEnabled:!!rolls\?\.ready,\.\.\.\(rolls\?\.ready\?\{\}:\{rerollsOff:!earn\?'sp-ledger-off':!respin\?'switch-off':rolls\.why\}\),rewardsEnabled:earn/);
 const {rewardsEnabled}=await import('../server/abyss-rewards.js');
 const env={ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net'};
 assert.equal(rewardsEnabled(env,{}),false);
 assert.equal(rewardsEnabled({...env,ABYSS_SP_EARNING:'1'},null),false);
 assert.equal(rewardsEnabled({...env,ABYSS_SP_EARNING:'1'},{}),true);
});


test('account return opens the account dialog without the splash, and nothing reads a payment receipt',async()=>{const js=await read('ecosystem/experience.js'),html=await read('ecosystem/template.html');assert.match(js,/returnParams.get\('view'\)==='account'/);assert.match(js,/openAccountReturn\(\)/);assert.match(js,/history.replaceState\(null,'','\/#universe'\)/);assert.match(js,/hideTransit\(\);reveal\(false\)/);assert.doesNotMatch(js+html,/sandbox-return-note|checkout/);});
test('public preview no longer links to the retired Pay page or names a retired product',async()=>{
 const page=await read('src/app/coming-soon/page.html'),nav=await read('deploy/universe/navigation.py'),host=await read('deploy/universe/whitepaper_host.py');
 assert.doesNotMatch(page,/pay\.html|SheeTy Pay|SP bundles|Nexus|SheeT Wallet|SheeT ID/);
 assert.match(nav,/privacy\.html">Privacy<\/a>/);assert.match(nav,/sweepstakes\.html#rules">Giveaway rules<\/a>/);
 assert.match(host,/location = \/community\.js \{\{ proxy_pass \{PORTAL\}\/community\.js; \}\}/);
});
