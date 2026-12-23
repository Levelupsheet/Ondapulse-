import test from 'node:test';
import assert from 'node:assert/strict';
import { productLauncher, products, services } from '../ecosystem/registry.mjs';
test('portal launchers only allow the matching active product origin', () => {
  assert.equal(productLauncher('abyss', 'https://abyss.sheethole.net'), 'https://abyss.sheethole.net/');
  assert.throws(() => productLauncher('cheat', 'https://cheat.sheethole.net'));
  assert.throws(() => productLauncher('onda', 'https://abyss.sheethole.net'));
});
test('registry has three distinct products and three condensed service descriptions', () => {
  assert.equal(new Set(products.map(product => product.id)).size, 3);
  assert.equal(services.filter(([, text]) => text.length > 0).length, 3);
  assert.deepEqual(services.map(([name])=>name), ['SheeT Wallet & Rewards','SheeT Plus & AI','$SheeT']);
});

test('production portal generates visible login modal and current destinations plus configured creator Short', async () => {
  const {mkdtemp,cp,readFile,rm}=await import('node:fs/promises');
  const {tmpdir}=await import('node:os');const {join}=await import('node:path');
  const {execFileSync}=await import('node:child_process');
  const dir=await mkdtemp(join(tmpdir(),'sheety-portal-'));
  try{
    await cp(new URL('../ecosystem/',import.meta.url),dir,{recursive:true});
    execFileSync(process.execPath,['build.mjs'],{cwd:dir,env:{...process.env,PORTAL_ORIGIN:'https://www.sheethole.net',EDUCATION_ORIGIN:'https://cheat.sheethole.net',ONDA_LAUNCH_ORIGIN:'https://onda.sheethole.net',ABYSS_LAUNCH_ORIGIN:'https://abyss.sheethole.net',PORTAL_CREATOR_JSON:'{}',PORTAL_APPROVED_VIDEO:'',PORTAL_UNIVERSE_VIDEO:''}});
    const html=await readFile(join(dir,'index.html'),'utf8');
    const launchTargets={
      onda:'https://onda.sheethole.net/',
      abyss:'https://abyss.sheethole.net/', gaming:'/gaming.html',quantum:'/quantum'
    };
    for (const destination of [...Object.keys(launchTargets),'ascension']) {
      const parts=html.split('id="destination-'+destination+'"');
      assert.equal(parts.length,2,'Expected one card for '+destination);
      const card=parts[1].split('</article>')[0];
      assert.ok(card.includes('data-scene="'+destination+'"'),destination);
      assert.match(card,/class="preview-open" aria-haspopup="dialog" data-preview="[^"]+"/);
      if(launchTargets[destination]){
        assert.ok(card.includes('class="launch" href="'+launchTargets[destination]+'"'),destination);
      }else{
        assert.match(card,/Coming soon/);
        assert.doesNotMatch(card,/class="launch"/);
      }
    }
    assert.doesNotMatch(html,/destination-nexus|SheeTy Nexus|href="\/nexus"/i);
    assert.match(html,/id="universe-quality"/);
    assert.match(html,/class="observatory"/);
    assert.doesNotMatch(html,/six-stage guest campaign|Guest play and Creator Corner/i);
    assert.match(html,/Fly solo as a guest/);
    assert.match(html,/id="project-preview"/);
    assert.doesNotMatch(html,/style="--slot:/);
    const gaming=await readFile(join(dir,'gaming.html'),'utf8');
    const rewards=await readFile(join(dir,'rewards.html'),'utf8');
    assert.match(rewards,/data-community-counter/);
    assert.match(rewards,/Rewards Exchange/);assert.match(rewards,/buy-respin/);assert.doesNotMatch(rewards,/buy-bank/);assert.match(rewards,/sweepstakes.html/);assert.doesNotMatch(rewards,/buy-ticket|1,000 SP/);assert.match(html,/data-community-counter/);const giveaway=await readFile(join(dir,"sweepstakes.html"),"utf8");assert.match(giveaway,/NO PURCHASE NECESSARY/);assert.match(giveaway,/id="entry-form" hidden/);assert.match(giveaway,/<dialog class="community-dialog" id="rules"/);assert.equal((giveaway.match(/<option value="[A-Z]{2}">/g)||[]).length,100);assert.doesNotMatch(html,/class="community-link"/);for (const section of ['su-header','su-launchpad','community-strip']) {
      const area=html.split('class="'+section+'"')[1]?.split(section==='su-header'?'</header>':section==='su-launchpad'?'</nav>':'</div>')[0];
      assert.equal((area?.match(/href="\/sweepstakes.html"/g)||[]).length,1,'One giveaway route in '+section);
    }
    assert.match(rewards,/https:\/\/onda\.sheethole\.net\//);assert.match(html,/href="\/rewards.html"/);
    const paper=await readFile(join(dir,'whitepaper.html'),'utf8');
    assert.match(html,/<section class="universe-faq"/);
    assert.match(html,/<details class="faq-expand">/);
    assert.match(html,/id="rewards-dialog"/);
    assert.match(html,/Browse SP rewards/);
    assert.match(rewards,/50 SP/);assert.doesNotMatch(rewards,/Open hangar|Open CheaTSheeT/);
    assert.match(html,/href="\/whitepaper.html"/);
    assert.match(paper,/Whitepaper · SheeTy Universe/);
    assert.match(paper,/https:\/\/www\.sheethole\.net\/#return/);
    assert.match(paper,/Launched on Base · payments disabled/);
    assert.match(paper,/not cash-redeemable balances|cash-redeemable balances/);
    assert.match(paper,/<nav class="paper-contents"/);
    assert.equal((paper.match(/<p class="kicker">Chapter /g)||[]).length,12);
    assert.match(paper,/Version 1.1/);assert.match(paper,/SheeTy Sweepstakes — Community Engagement &amp; Promotional Rewards/);assert.match(paper,/No purchase is necessary/);
    assert.match(html,/<button class="login-button" id="login-open"/);
    assert.ok(html.includes('src="/universe-icon.svg"'));
    assert.match(html,/<footer class="site-footer"><span class="site-copyright">© 2026 SheeTy Universe\. All rights reserved\.<\/span>/);
    assert.match(html,/<aside class="token-disclaimer"[^>]*>/);
    assert.ok(html.includes('$SheeT is a meme coin with no intrinsic value or expectation of financial return. There is no formal team or roadmap. Not financial advice. Always DYOR.'));
    const section=html.slice(html.indexOf('<section class="services"'),html.indexOf('<aside class="token-disclaimer"'));
    assert.equal((section.match(/<details(?:\s|>)/g)||[]).length,3);
    assert.doesNotMatch(section,/<summary>SheeT ID<\/summary>/);
    assert.match(section,/<details id="sheet-token"><summary>\$SheeT<\/summary>/);
    assert.match(section,/Contract address \(CA\)/);
    assert.match(section,/0xe2a762499bC8553C9103314d19D4a16a8A9aCccc/);
    assert.match(section,/href="\/sheet.html"/);
    assert.match(gaming,/© 2026 SheeTy Universe/);
    assert.match(html,/<dialog id="login-dialog"/);
    assert.match(html,/id="universe-transit"/);
    assert.match(html,/Preview · Coming soon/);
    assert.match(gaming,/href="\/#return"/);
    assert.match(html,/api\/auth\/google\?return=universe/);
    const modal=html.slice(html.indexOf('<dialog id="login-dialog"'),html.indexOf('</dialog>'));
    assert.match(modal,/id="sheet-wallet-balance"/);
    assert.match(modal,/X \/ Twitter/);
    assert.match(modal,/Coming soon/);
    assert.doesNotMatch(modal,/class="product-login/);
    assert.match(html,/data-sheet-broker="https:\/\/onda\.sheethole\.net\/"/);
    assert.doesNotMatch(html+rewards+paper,/cheatsheet|destination-cheat|cheat[.]sheethole/i);
    assert.match(html,/Continue with Google/);
    assert.match(gaming,/Arc Raiders · SheeT Gaming/);
    assert.equal((gaming.match(/youtube-nocookie\.com\/embed\/6FOUe6u3dUA/g)||[]).length,1);
    assert.match(gaming,/Meet the creators/);
    assert.match(gaming,/youtube-nocookie\.com\/embed\/6FOUe6u3dUA/);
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

