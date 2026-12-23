import {renderPage} from './shell.mjs';
import {readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from "node:crypto";
import {games,products,futureExperiences,productLauncher} from './registry.mjs';
import {creatorPage} from './creator.mjs';
import {faqSection,whitepaperPage} from './whitepaper.mjs';
const file = name => new URL(name,import.meta.url);
const env = process.env;
const links = {
  onda:productLauncher('onda',env.ONDA_LAUNCH_ORIGIN),
  abyss:productLauncher('abyss',env.ABYSS_LAUNCH_ORIGIN),gaming:'/gaming.html',quantum:'/quantum'
};
const [onda, abyss, gaming] = products;
const launch = p => links[p.id]
  ? `<a class="launch" href="${links[p.id]}">${p.action} <span aria-hidden="true">↗</span></a>`
  : `<small>${p.status}</small>`;
const cards = [...games,gaming,...futureExperiences,onda].map(p => `
  <article id="destination-${p.id}" class="card ${p.id}">
    <div class="scene" aria-hidden="true"><canvas data-scene="${p.id}"></canvas></div>
    <div class="copy">
      <p class="kicker">${p.role}</p>
      <h3><button type="button" class="preview-open" aria-haspopup="dialog" data-preview="${p.preview}">${p.name}</button></h3>
      <p>${p.tagline}</p>${launch(p)}
    </div>
  </article>`).join('');
const flagship = `<article class="card abyss" id="destination-abyss">
  <div class="flight-art" aria-hidden="true">
    <div class="radar"></div><img src="/dock-shuttle.png" alt="" width="1600" height="1600" decoding="async" fetchpriority="low">
  </div>
  <div class="flight-copy">
    <p class="kicker">Browser game · Space combat</p>
    <h1>SheeTy <em>Abyss</em></h1>
    <p>${abyss.tagline}</p>
    <div class="flight-actions">${launch(abyss)}
      <button type="button" class="preview-open" aria-label="Mission briefing for SheeTy Abyss" aria-haspopup="dialog" data-preview="${abyss.preview}">Mission briefing</button>
    </div>
    <p class="progress-note">Play as a guest. Log in to save your ship.</p>
  </div>
</article>`;
let video='';
if (env.PORTAL_APPROVED_VIDEO) {
  if(env.PORTAL_VIDEO_RIGHTS_VERIFIED!=='true') throw Error('Video rights verification required');
  await copyFile(env.PORTAL_APPROVED_VIDEO,file('horizon.mp4'));
  // Derive a still from the same authorized video if ffmpeg is available.
  const poster=fileURLToPath(file('horizon-poster.jpg'));
  await rm(poster,{force:true});
  // The production still comes from frame zero of the approved nebula clip.
  const pinned = createHash('sha256').update(await readFile(file('horizon.mp4'))).digest('hex')==='2f6e6bd450a6630a0ec5b1d3c33538b2a899bc0f7e6822eebc15791898cc24ef';
  if(pinned)await copyFile(file('horizon-fallback.jpg'),poster);
  const available=pinned||spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',fileURLToPath(file('horizon.mp4')),'-vf','scale=1440:-2','-frames:v','1',poster],{timeout:10000}).status===0;
  const posterAttr=available?' poster="/horizon-poster.jpg"':'';
  if(!posterAttr)await rm(poster,{force:true});
  video=(posterAttr?'<img id="horizon-poster" fetchpriority="high" src="/horizon-poster.jpg" alt="" aria-hidden="true">':'<canvas id="horizon-still" aria-hidden="true"></canvas>')+'<video id="horizon-video" data-src="/horizon.mp4" autoplay muted loop playsinline webkit-playsinline preload="auto"'+posterAttr+' aria-hidden="true" tabindex="-1"></video>';
}else{
  await copyFile(file('horizon-fallback.jpg'),file('horizon-poster.jpg'));
  video='<img id="horizon-poster" fetchpriority="high" src="/horizon-poster.jpg" alt="" aria-hidden="true">';
}
let universeVideo='',pageBackdrop='';
if (env.PORTAL_UNIVERSE_VIDEO) {
  if(env.PORTAL_UNIVERSE_VIDEO_RIGHTS_VERIFIED!=='true') throw Error('Universe video rights verification required');
  await copyFile(env.PORTAL_UNIVERSE_VIDEO,file('universe-background.mp4'));
  const still=fileURLToPath(file('universe-poster.jpg'));
  await rm(still,{force:true});
  const frame=spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',fileURLToPath(file('universe-background.mp4')),'-vf','scale=960:-2','-frames:v','1',still],{timeout:10000});
  if(frame.status===0)pageBackdrop='<div class="page-backdrop" aria-hidden="true"><img src="/universe-poster.jpg" alt=""></div>';
  else await rm(still,{force:true});
  universeVideo='<div class="observatory-sky" aria-hidden="true"><video id="universe-video" data-src="/universe-background.mp4" muted loop playsinline preload="none" tabindex="-1"></video><canvas class="sky-composite" hidden></canvas></div>';
}
const origin = env.PORTAL_ORIGIN || 'https://www.sheethole.net';
if (!['https://www.sheethole.net','https://www-staging.sheethole.net'].includes(origin)) {
  throw Error('Unexpected portal origin');
}
if (origin === 'https://www.sheethole.net' && [links.onda,links.abyss].some(url => url?.includes('-staging.'))) {
  throw Error('Production cannot link to staging');
}
async function publish(page, html) {
  await writeFile(file(page+'.html'), renderPage(page,html,{origin,links}));
}
const creatorConfig=JSON.parse(env.PORTAL_CREATOR_JSON || '{}');
if(!Array.isArray(creatorConfig.videos))creatorConfig.videos=[];
const arcClip=creatorConfig.videos.find(v=>v.id==='6FOUe6u3dUA');
if(arcClip)Object.assign(arcClip,{type:'short',category:'Arc Raiders',featured:true});
else creatorConfig.videos.unshift({type:'short',id:'6FOUe6u3dUA',title:'Arc Raiders · SheeT Gaming',category:'Arc Raiders',featured:true});
const template=await readFile(file('template.html'),'utf8');
await publish('index',template.replace('data-sheet-broker=""',`data-sheet-broker="${links.onda||''}"`).replace('<section id="entrance"',video ? '<section id="entrance" class="horizon-loading"' : '<section id="entrance"').replace('<!--horizon-loader-->',video ? '<div class="horizon-loader" role="status" aria-live="polite"><div class="loader-orbit" aria-hidden="true"><div class="loader-pulse"></div><div class="loader-pulse second"></div><img src="/universe-icon.svg" width="72" height="72" alt=""></div><span>Preparing the Universe…</span><div class="loader-indicator" aria-hidden="true"><i></i><i></i><i></i></div></div>' : '').replace('<!--horizon-art-->','<canvas class="sky"></canvas><div class="accretion"><i></i></div>').replace('<!--video-->',video).replace('<!--universe-video-->',universeVideo) .replace('<!--flagship-->',flagship).replace('<!--products-->',cards).replace('<!--project-faq-->',faqSection()));
await publish('gaming', creatorPage(creatorConfig));
await publish('whitepaper', whitepaperPage(origin));

const stateOptions='AL:Alabama|AK:Alaska|AZ:Arizona|AR:Arkansas|CA:California|CO:Colorado|CT:Connecticut|DE:Delaware|FL:Florida|GA:Georgia|HI:Hawaii|ID:Idaho|IL:Illinois|IN:Indiana|IA:Iowa|KS:Kansas|KY:Kentucky|LA:Louisiana|ME:Maine|MD:Maryland|MA:Massachusetts|MI:Michigan|MN:Minnesota|MS:Mississippi|MO:Missouri|MT:Montana|NE:Nebraska|NV:Nevada|NH:New Hampshire|NJ:New Jersey|NM:New Mexico|NY:New York|NC:North Carolina|ND:North Dakota|OH:Ohio|OK:Oklahoma|OR:Oregon|PA:Pennsylvania|RI:Rhode Island|SC:South Carolina|SD:South Dakota|TN:Tennessee|TX:Texas|UT:Utah|VT:Vermont|VA:Virginia|WA:Washington|WV:West Virginia|WI:Wisconsin|WY:Wyoming'.split('|').map(x=>{const [code,name]=x.split(':');return '<option value="'+code+'">'+name+'</option>';}).join('');
for (const page of ['rewards','sweepstakes','privacy','sheet']) {
  const source = await readFile(file(page+'-template.html'),'utf8');
  await publish(page,source.replaceAll('<!--states-->',stateOptions).replace('<!--page-backdrop-->',pageBackdrop));
}
