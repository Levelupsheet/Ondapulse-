import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('prelaunch screen is default for public HTML and uses no live figures',async()=>{assert.match(await read('server/service.js'),/ONDA_PUBLIC_WORKSPACE !== 'true'/);assert.match(await read('scripts/build.mjs'),/coming-soon\.html/);const page=await read('src/app/coming-soon/page.html');assert.match(page,/Coming soon/);assert.match(page,/No live market data/);});
test('branded transition replaces scaling and return link requests loading state',async()=>{const js=await read('ecosystem/experience.js');assert.match(js,/showTransit\(/);assert.doesNotMatch(js,/element\.classList\.add\('depart'\)/);assert.match(js,/location.hash==='#return'/);assert.match(await read('deploy/universe/navigation.py'),/#return/);});

test('historical replay preserves cash, calculates gains and losses, rejects invalid snapshots',async()=>{
 const {snapshots,values,cachedPoint}=await import('../src/app/coming-soon/history-replay.js');
 const frames=values(snapshots);
 assert.deepEqual(frames[0].values,[50,50,50]);
 assert.equal(frames[1].values[1],50);
 assert.ok(frames[3].values[0]<frames[2].values[0]);
 assert.equal(frames.at(-1).values[2],50*1.84/.009873);
 assert.equal(cachedPoint({mode:'example',assets:[]}),null);
 const assets=['BTC','ETH','XRP'].map((s,i)=>({id:'crypto:'+s,market:'crypto',price:i+1}));
 assert.ok(cachedPoint({mode:'snapshot',generatedAt:'2026-01-01T00:00:00Z',assets},Date.parse('2026-02-01')));
 assert.equal(cachedPoint({mode:'snapshot',generatedAt:'2026-01-01T00:00:00Z',assets:assets.slice(1)},Date.parse('2026-02-01')),null);
});
test('portal sign-out is signed-in only and restricted to trusted origins',async()=>{
 const template=await read('ecosystem/template.html'),js=await read('ecosystem/experience.js'),google=await read('server/google.js');
 assert.match(template,/id="sheet-signout" method="post" hidden/);
 assert.match(js,/signout.hidden=!signedIn/);
 assert.match(js,/api\/auth\/logout\?return=universe/);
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
 assert.match(page,/BTC/);assert.match(page,/ETH/);assert.match(page,/XRP/);
 assert.match(await read('server/service.js'),/previewPage \? "media-src 'self' https:\/\/www.sheethole.net/);
});
test('continuous replay interpolates without changing historical endpoints or hiding losses',async()=>{
 const {snapshots,values,interpolatedFrame}=await import('../src/app/coming-soon/history-replay.js');
 const frames=values(snapshots);
 assert.deepEqual(interpolatedFrame(frames,0).values,[50,50,50]);
 const halfway=interpolatedFrame(frames,2.5);
 assert.equal(halfway.sampled,false);
 assert.equal(halfway.values[0],(frames[2].values[0]+frames[3].values[0])/2);
 assert.ok(halfway.values[0]<frames[2].values[0]&&halfway.values[0]>frames[3].values[0]);
 assert.equal(interpolatedFrame(frames,.5).prices[1],null);
 assert.deepEqual(interpolatedFrame(frames,frames.length-1).values,frames.at(-1).values);
 assert.equal(interpolatedFrame(frames,frames.length-1).sampled,true);
 const page=await read('src/app/coming-soon/page.html');
 assert.equal((page.match(/class="feature-demo"/g)||[]).length,6);
 assert.match(page,/illustrative data, not live features/);
 assert.match(page,/interpolated for illustration/);
});
