import test from 'node:test';
import assert from 'node:assert/strict';
import {cp, mkdtemp, readFile, rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pilotBoard} from '../server/pilot-board.js';
import {communityHandler} from '../server/community.js';

const env={ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net'};
const portal='https://www.sheethole.net';
function record(overrides={}) {
  return {subject:'private',email:'private',pilot:21,visits:3,score:140,day_rank:1,
    day_place:1,score_rank:4,score_place:4,mine:false,...overrides};
}
const database=rows=>({query:async()=>({rows})});
test('public rankings share ties, sort independently and never disclose private columns',async()=>{
  const rows=[record(),record({pilot:14,visits:3,score:650,day_place:2,score_place:1,score_rank:1})];
  const board=await pilotBoard(database(rows),null);
  assert.deepEqual(board.days.map(row=>row.rank),[1,1]);
  assert.deepEqual(board.scores.map(row=>row.value),[650,140]);
  assert.equal(board.me,null);
  assert.doesNotMatch(JSON.stringify(board),/subject|private|email|google:/);
  assert.ok(board.awards.every(a=>!a.earned));
});
test('a signed-in participant outside the top ten earns badges without a winning score',async()=>{
  for (const [visits,earned] of [[0,0],[1,1],[2,1],[3,2],[7,3],[31,3]]) {
    const row=record({mine:true,visits,score:0,day_rank:11,day_place:12});
    const board=await pilotBoard(database([row]),'google:private');
    assert.equal(board.me.dayRank,visits?11:null);
    assert.equal(board.me.scoreRank,null);
    assert.equal(board.days.length+board.scores.length,0);
    assert.equal(board.awards.filter(a=>a.earned).length,earned);
  }
});
test('leaderboard accepts read-only requests from the portal and handles unavailable storage',async()=>{
  const path=new URL('/api/community/leaderboard',env.ONDAPULSE_PUBLIC_ORIGIN);
  async function call(method,origin,pool) {
    let result;
    const handler=communityHandler(pool,null,null,env,()=>false);
    const res={writeHead:(status,headers)=>{result={status,headers};},end:data=>{result.data=JSON.parse(data);}};
    await handler({method,headers:{origin}},res,path,()=>assert.fail('read-only route'));
    return result;
  }
  const ok=await call('GET',portal,database([]));
  assert.equal(ok.status,200);
  assert.equal(ok.headers['Cache-Control'],'no-store');
  assert.equal(ok.headers['Access-Control-Allow-Origin'],portal);
  assert.deepEqual(ok.data.scores,[]);
  assert.equal((await call('POST',portal,null)).status,405);
  assert.equal((await call('GET','https://elsewhere.invalid',null)).status,403);
  assert.equal((await call('GET',portal,null)).status,503);
});
test('all portal pages expose direct navigation and preserve no-cost entry and guest play',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'universe-portal-'));
  try{
    await cp(new URL('../ecosystem/',import.meta.url),folder,{recursive:true,filter:src=>!src.endsWith('node_modules')});
    const build=abyss=>execFileSync(process.execPath,['build.mjs'],{cwd:folder,
      env:{...process.env,PORTAL_ORIGIN:portal,ABYSS_LAUNCH_ORIGIN:abyss,ONDA_LAUNCH_ORIGIN:env.ONDAPULSE_PUBLIC_ORIGIN}});
    const get=name=>readFile(join(folder,name+'.html'),'utf8');
    build('https://abyss.sheethole.net');
    const pages=['index','gaming','rewards','sweepstakes','pay','privacy','whitepaper','sheet'];
    for(const name of pages) {
      const html=await get(name);
      assert.equal((html.match(/aria-label="Main navigation"/g)||[]).length,1,name);
      const nav=html.split('aria-label="Main navigation">')[1].split('</nav>')[0];
      for (const url of ['https://abyss.sheethole.net/','/quantum','/gaming.html','/rewards.html#leaderboard','/rewards.html','/sweepstakes.html'])
        assert.ok(nav.includes('href="'+url+'"'),name+' missing '+url);
      assert.doesNotMatch(nav,/nexus|cheatsheet/i);
    }
    const launch=await get('index'),rewards=await get('rewards'),giveaway=await get('sweepstakes');
    assert.match(launch,/class="su-play" href="https:\/\/abyss.sheethole.net\/" data-play-abyss/);
    assert.match(launch,/Play solo as a guest/);
    assert.match(rewards,/id="leaderboard"/);
    assert.match(rewards,/id="badges"/);
    assert.match(rewards,/api\/auth\/google\?return=rewards/);
    assert.match(giveaway,/api\/auth\/google\?return=giveaway/);
    assert.match(giveaway,/id="entry-form" hidden/);
    assert.match(giveaway,/id="wait-form" hidden/);
    assert.doesNotMatch(giveaway,/id="entry-email-notices" checked/);
    build('');
    assert.match(await get('index'),/class="su-play" href="\/#destination-abyss"/);
  }finally{await rm(folder,{recursive:true,force:true});}
});
