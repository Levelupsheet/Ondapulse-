import test from 'node:test';
import assert from 'node:assert/strict';
import { productLauncher, products, games } from '../ecosystem/registry.mjs';
test('portal launchers only allow the matching active product origin', () => {
  assert.equal(productLauncher('abyss', 'https://abyss.sheethole.net'), 'https://abyss.sheethole.net/');
  assert.throws(() => productLauncher('cheat', 'https://cheat.sheethole.net'));
  assert.throws(() => productLauncher('onda', 'https://abyss.sheethole.net'));
});
// Master directive V1.9, decisions D4 to D7: SheeTy Nexus, SheeTy Pay, the wallet and the SheeT ID name are gone.
test('registry has three distinct products, one race, and none of the retired destinations', async () => {
  assert.equal(new Set(products.map(product => product.id)).size, 3);
  assert.deepEqual(games.map(game => game.id), ['quantum']);
  const registry = await import('../ecosystem/registry.mjs');
  assert.equal(registry.services, undefined);
  assert.doesNotMatch(JSON.stringify([products, games, registry.futureExperiences]), /nexus|wallet|sheety pay|sheet id/i);
});

const retiredTerms = /Nexus|SheeTy Pay|SheeT Wallet|wallet|marketplace|SheeT ID/i;
test('production portal: direct launch, account dialog, current destinations, and no retired term on any page', async () => {
  const {mkdtemp,cp,readFile,rm,readdir}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');const {join}=await import('node:path');
  const {execFileSync}=await import('node:child_process');
  const dir=await mkdtemp(join(tmpdir(),'sheety-portal-'));
  try{
    await cp(new URL('../ecosystem/',import.meta.url),dir,{recursive:true});
    execFileSync(process.execPath,['build.mjs'],{cwd:dir,env:{...process.env,PORTAL_ORIGIN:'https://www.sheethole.net',EDUCATION_ORIGIN:'https://cheat.sheethole.net',ONDA_LAUNCH_ORIGIN:'https://onda.sheethole.net',ABYSS_LAUNCH_ORIGIN:'https://abyss.sheethole.net',PORTAL_CREATOR_JSON:'{}',PORTAL_APPROVED_VIDEO:'',PORTAL_UNIVERSE_VIDEO:''}});
    const page=name=>readFile(join(dir,name+'.html'),'utf8');
    const names=['index','gaming','rewards','sweepstakes','privacy','sheet','whitepaper'];
    const pages=Object.fromEntries(await Promise.all(names.map(async name=>[name,await page(name)])));
    const html=pages.index;
    const station=html.indexOf('class="observatory"');
    assert.ok(station>html.indexOf('<main id="universe"') && station<html.indexOf('id="destination-abyss"'));
    assert.ok(html.includes('src="/orbital-observatory.webp"') && html.includes('href="/station-flight.js"'));
    assert.ok(!html.includes('class="map-toggle"'));
    const launchTargets={
      onda:'https://onda.sheethole.net/',
      abyss:'https://abyss.sheethole.net/', gaming:'/gaming.html',quantum:'/quantum'
    };
    for (const destination of [...Object.keys(launchTargets),'ascension']) {
      const parts=html.split('id="destination-'+destination+'"');
      assert.equal(parts.length,2,'Expected one card for '+destination);
      const card=parts[1].split('</article>')[0];
      if(launchTargets[destination]){
        assert.ok(card.includes('class="launch" href="'+launchTargets[destination]+'"'),destination);
      }else{
        assert.match(card,/Coming soon/);
        assert.doesNotMatch(card,/class="launch"/);
      }
    }
    assert.equal(html.split('id="destination-nexus"').length,1);
    // Every page: one shared header and account dialog, no retired wording anywhere a visitor can read,
    // no page-specific stylesheet, no link to a retired address, no link to staging.
    for(const [name,text] of Object.entries(pages)){
      const visible=text.replace(/<script[\s\S]*?<\/script>/g,'').replace(/\s(?:id|class|for|name|data-[\w-]+)="[^"]*"/g,'');
      assert.doesNotMatch(visible,retiredTerms,name);
      assert.doesNotMatch(text,/href="[^"]*(?:\/pay\.html|\/nexus|pay\.css|community\.css|rewards\.css|whitepaper\.css)/,name);
      assert.doesNotMatch(text,/-staging\.sheethole\.net/,name);
      assert.doesNotMatch(text,/cheatsheet|destination-cheat|cheat[.]sheethole/i,name);
      assert.ok(text.includes('/universe.css'),name);
      assert.equal((text.match(/id="login-open"/g)||[]).length,1,name);
      assert.match(text,/© 2026 SheeTy Universe/,name);
      assert.doesNotMatch(text,/<script(?![^>]*\bsrc=)[^>]*>/,name+' has an inline script');
      assert.doesNotMatch(text,/\sstyle="/,name+' has an inline style');
    }
    for(const file of await readdir(dir))assert.doesNotMatch(file,/^(?:pay\.html|pay\.css|sheet-market\.js|community\.css|rewards\.css|whitepaper\.css)$/);
    assert.match(html,/id="universe-quality"/);
    assert.match(html,/class="observatory"/);
    // The Abyss briefing describes the whole loop in five text steps, and the member count
    // stays hidden until it has loaded.
    assert.match(html,/data-preview="One flight, five steps\. Play as a guest, or sign in to keep your ship\."/);
    assert.equal(html.match(/data-steps="([^"]+)"/)?.[1].split('|').length,5);
    assert.match(html,/land on its planet and race the wormhole/);
    assert.match(html,/<ol id="preview-steps" hidden><\/ol>/);
    assert.doesNotMatch(html,/<p class="(?:splash-members|kicker)"><strong data-community-counter>/,'the member count starts hidden');
    assert.match(html,/<a class="badge-link faction-pledge" href="https:\/\/[^"]+">Pledge in the hangar →<\/a>/);
    assert.match(html,/id="project-preview"/);
    assert.match(html,/data-play/);
    assert.match(html,/<section class="universe-faq"/);
    assert.match(html,/href="\/whitepaper.html"/);
    assert.match(html,/href="\/sheet.html"/);
    assert.match(html,/<button class="login-button" id="login-open"/);
    assert.ok(html.includes('src="/universe-icon.svg"'));
    assert.match(html,/<aside class="token-disclaimer"[^>]*>/);
    const disclaimer='$SheeT is a meme coin with no intrinsic value or expectation of financial return. There is no formal team or roadmap. Not financial advice. Always DYOR.';
    assert.ok(html.includes(disclaimer));assert.ok(pages.sheet.includes(disclaimer));
    assert.match(pages.sheet,/0xe2a762499bC8553C9103314d19D4a16a8A9aCccc/);
    assert.match(html,/<dialog id="login-dialog"/);
    assert.match(html,/id="universe-transit"/);
    assert.match(html,/Preview · Coming soon/);
    assert.match(html,/api\/auth\/google\?return=universe/);
    const modal=html.slice(html.indexOf('<dialog id="login-dialog"'),html.indexOf('</dialog>',html.indexOf('<dialog id="login-dialog"')));
    assert.match(modal,/id="account-balance"/);
    assert.match(modal,/id="sheet-signout" method="post" hidden/);
    assert.match(modal,/SheeT Points/);
    assert.doesNotMatch(modal,/class="product-login/);
    assert.match(html,/data-sheet-broker="https:\/\/onda\.sheethole\.net\/"/);
    assert.match(html,/Continue with Google/);
    // Standings are shown as unavailable until the hub reads the contract; never sample players.
    assert.match(html,/id="standings"/);
    assert.doesNotMatch(html,/Pilot \d{3}/);
    const rewards=pages.rewards,giveaway=pages.sweepstakes,paper=pages.whitepaper,gaming=pages.gaming;
    assert.match(rewards,/Rewards Exchange/);assert.match(rewards,/buy-respin/);assert.doesNotMatch(rewards,/buy-bank/);assert.match(rewards,/sweepstakes.html/);assert.doesNotMatch(rewards,/buy-ticket|1,000 SP/);
    assert.match(rewards,/50 SP/);assert.doesNotMatch(rewards,/Open hangar|Open CheaTSheeT/);
    // Giveaway: restyle only. Both forms keep the full state list, and the rules text is intact.
    assert.match(giveaway,/NO PURCHASE NECESSARY/);assert.match(giveaway,/id="entry-form" hidden/);assert.match(giveaway,/id="wait-form" hidden/);
    assert.doesNotMatch(giveaway,/<!--states-->/);
    const options=select=>(giveaway.split('id="'+select+'"')[1].split('</select>')[0].match(/<option/g)||[]).length;
    assert.equal(options('entry-state'),options('wait-state'));assert.ok(options('entry-state')>=50,'state list '+options('entry-state'));
    assert.match(giveaway,/api\/auth\/google\?return=giveaway/);
    assert.match(paper,/Whitepaper · SheeTy Universe/);
    assert.match(paper,/https:\/\/www\.sheethole\.net\/#return/);
    assert.match(paper,/<nav class="paper-contents"/);
    assert.equal((paper.match(/<p class="kicker">Chapter /g)||[]).length,12);
    assert.match(paper,/Version 1.1/);assert.match(paper,/SheeTy Sweepstakes — Community Engagement &amp; Promotional Rewards/);assert.match(paper,/No purchase is necessary/);
    assert.match(gaming,/Arc Raiders · SheeT Gaming/);
    assert.match(gaming,/Meet the creators/);
    // Creator clips load their player only when asked: no frame in the page, one play control per clip.
    assert.doesNotMatch(gaming,/<iframe/);
    assert.equal((gaming.match(/data-src="https:\/\/www\.youtube-nocookie\.com\/embed\/6FOUe6u3dUA"/g)||[]).length,1);
    assert.match(gaming,/youtube\.com\/watch\?v=6FOUe6u3dUA/);
  }finally{await rm(dir,{recursive:true,force:true});}
});


test('horizon fallback remains available until video playback or poster display', async () => {
  const {mkdtemp,cp,readFile,writeFile,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');const {join}=await import('node:path');
  const {execFileSync}=await import('node:child_process');
  const dir=await mkdtemp(join(tmpdir(),'sheety-horizon-'));
  try {
    await cp(new URL('../ecosystem/',import.meta.url),dir,{recursive:true});
    const fixture=join(dir,'fixture.mp4');await writeFile(fixture,'test-only media fixture');
    const build=(video)=>execFileSync(process.execPath,['build.mjs'],{cwd:dir,env:{...process.env,PORTAL_APPROVED_VIDEO:video,PORTAL_VIDEO_RIGHTS_VERIFIED:'true',PORTAL_UNIVERSE_VIDEO:'',PORTAL_CREATOR_JSON:'{}'}});
    build(fixture);
    let html=await readFile(join(dir,'index.html'),'utf8');
    assert.match(html,/<video id="horizon-video"/);
    assert.match(html,/class="horizon-loading"/);
    assert.match(html,/Preparing the Universe/);
    assert.match(html,/class="loader-orbit" aria-hidden="true"/);
    assert.match(html,/class="loader-pulse second"/);
    assert.match(html,/class="loader-indicator" aria-hidden="true"/);
    const css=await readFile(join(dir,'universe.css'),'utf8');
    assert.match(css,/horizon-orbit-spin/);
    assert.match(css,/var\(--wash\) 40%,transparent/);
    assert.match(css,/rgba\(18,18,20,\.62\)/);
    assert.match(html,/<canvas class="sky"/);
    assert.match(css,/cosmos:has\(video\.playing\) :is\(\.sky,\.accretion\)\{visibility:hidden/);
    assert.match(html,/class="enter" href="#universe"/);
    assert.doesNotMatch(html,/class="skip"|id="horizon-play"|Play background video/);
    build('');html=await readFile(join(dir,'index.html'),'utf8');
    assert.match(html,/<canvas class="sky"/);
    assert.doesNotMatch(html,/<video id="horizon-video"/);
    assert.match(html,/id="horizon-poster"/);
  } finally {await rm(dir,{recursive:true,force:true});}
});


test('Universe video warms after splash playback without starting offscreen playback and displays a decoded frame', async () => {
  const {readFile}=await import('node:fs/promises');
  const js=await readFile(new URL('../ecosystem/experience.js',import.meta.url),'utf8');
  const css=await readFile(new URL('../ecosystem/universe.css',import.meta.url),'utf8');
  const preparation=js.slice(js.indexOf('function prepareUniverseVideo()'),js.indexOf('function showUniverseFrame()'));
  assert.match(preparation,/preload='auto'/);
  assert.match(preparation,/universeVideo\.load\(\)/);
  assert.doesNotMatch(preparation,/\.play\(/);
  assert.match(preparation,/reduced\.matches/);
  assert.match(preparation,/saveData/);
  assert.match(js,/settleEntrance\(\);syncVideoVisibility\(\);prepareUniverseVideo\(\);/);
  assert.match(js,/prepareUniverseVideo\(\);\s*if\(skip/);
  assert.match(js,/readyState>=2/);
  assert.match(js,/addEventListener\('loadeddata',showUniverseFrame\)/);
  assert.match(css,/video:is\(\.playing,\.has-frame\)/);
});


test('desktop loader has a minimum dwell without delaying mobile, skip or reduced motion',async()=>{
  const {readFile}=await import('node:fs/promises');
  const js=await readFile(new URL('../ecosystem/experience.js',import.meta.url),'utf8');
  assert.match(js,/min-width: 861px.*pointer: fine/);
  assert.match(js,/function motionDuration\(desktopMs,mobileMs\)\{return reduced.matches\?0:desktopMotion.matches\?desktopMs:mobileMs/);
  assert.match(js,/motionDuration\(1500,900\)-\(performance.now\(\)-entranceStarted\)/);
  assert.match(js,/showFirstFrame\(\);\},remaining\)/);
  assert.match(js,/setTimeout\(fallback,6500\)/);
  assert.match(js,/clearTimeout\(firstFrameTimer\)/);
  assert.match(js,/if\(skip \|\| reduced.matches\)finish\(\)/);
  assert.match(js,/card\?1000:motionDuration\(900,520\)/);
  assert.match(js,/motionDuration\(1200,850\)/);
});


test('Creator Corner supports two operator-configured additional public creators and rejects unsafe links',async()=>{
  const {creatorPage}=await import('../ecosystem/creator.mjs');
  const first={name:'Creator One',youtube:'https://www.youtube.com/@creator-one',videos:[{type:'short',id:'abcdefghijk',title:'Example clip',category:'Arc Raiders'}]};
  const second={name:'Creator Two',youtube:'https://www.youtube.com/@creator-two'};
  const html=creatorPage({creators:[first,second]});
  assert.match(html,/Creator One/);
  assert.match(html,/Creator Two/);
  assert.match(html,/youtube-nocookie\.com\/embed\/abcdefghijk/);
  assert.throws(()=>creatorPage({creators:[first,second,{name:'Third'}]}),/Maximum/);
  assert.throws(()=>creatorPage({creators:[{...first,youtube:'https://evil.example/@creator'}]}),/Invalid creator channel/);
  assert.throws(()=>creatorPage({creators:[first,first]}),/duplicate/);
  assert.match(creatorPage({creators:[{name:'<script>'}]}),/&lt;script&gt;/);
});

test('entrance waits for decoded media and allows gesture playback when autoplay fails',async()=>{
 const {readFile}=await import('node:fs/promises');
 const js=await readFile(new URL('../ecosystem/experience.js',import.meta.url),'utf8');
 const build=await readFile(new URL('../ecosystem/build.mjs',import.meta.url),'utf8');
 assert.match(js,/video.readyState<2/);
 assert.match(js,/\['loadeddata','canplay','playing','timeupdate'\]/);
 assert.match(js,/video.defaultMuted=true;video.muted=true;video.playsInline=true/);
 assert.match(js,/intro.addEventListener\('pointerdown'/);
 assert.doesNotMatch(build,/Play background video/);
 assert.match(build,/horizon-poster.jpg/);
 assert.match(build,/autoplay muted loop playsinline/);
});

