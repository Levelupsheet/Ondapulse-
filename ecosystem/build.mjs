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
  ? `<a class="launch" href="${links[p.id]}"${p.id==='abyss'?' data-play':''}>${p.action} <span aria-hidden="true">↗</span></a>`
  : `<small>${p.status}</small>`;
const symbols = {
  quantum:'<ellipse rx="21" ry="12" cx="32" cy="32" transform="rotate(-42 32 32)"/><ellipse rx="28" ry="17" cx="32" cy="32" transform="rotate(-42 32 32)"/><path d="m7 50 31-26-6 11-9 1"/>',
  gaming:'<path d="M15 15h34l9 17-9 17H15L6 32Z"/><path d="M27 23v18l14-9Z"/><path d="M22 9h19m-19 46h19"/>',
  ascension:'<path d="m8 48 24-38 24 38-24-13zM19 50l13-8 13 8M32 10v25"/><circle cx="32" cy="52" r="2"/>',
  onda:'<circle cx="32" cy="32" r="23"/><path d="M4 35h14l7-12 8 18 7-13 4 7h16M23 53h18"/>'
};
const cards = [...games,gaming,...futureExperiences,onda].map(p => `
  <article id="destination-${p.id}" class="card ${p.id}">
    <div class="copy">
      <svg class="route-emblem" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round">${symbols[p.id]}</svg>
      <p class="kicker">${p.role}</p>
      <h3><button type="button" class="preview-open" aria-haspopup="dialog" data-preview="${p.preview}">${p.name}</button></h3>
      ${launch(p)}
    </div>
  </article>`).join('');
const flagship = `<article class="card abyss" id="destination-abyss">
  <div class="flight-copy">
    <p class="kicker">Space combat</p>
    <h1>SheeTy <em>Abyss</em></h1>
    <p class="objective">Fly your ship, beat each guardian, land on its planet and race the wormhole. Extract to keep your shards.</p>
    <div class="flight-actions">${launch(abyss)}
      <button type="button" class="preview-open" aria-label="Mission briefing for SheeTy Abyss" aria-haspopup="dialog" data-preview="${abyss.preview}" data-steps="${abyss.steps.join('|')}">Mission briefing</button>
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
  // The approved 4K/60 source can saturate a phone decoder alongside WebGL.
  // Only the published sky is resized. Keep the pinned inputs, splash and URL intact.
  const sky=file('universe-background.mp4');
  const encode=spawnSync('ffmpeg',[
    '-nostdin','-loglevel','error','-y','-i',env.PORTAL_UNIVERSE_VIDEO,
    '-map','0:v:0','-an','-vf',"scale='min(iw,1920)':-2:flags=lanczos",
    '-fpsmax','30','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast',
    '-crf','17','-maxrate','6M','-bufsize','12M','-movflags','+faststart',
    fileURLToPath(sky)
  ],{timeout:120000});
  if(encode.status!==0)await copyFile(env.PORTAL_UNIVERSE_VIDEO,sky);
  const still=fileURLToPath(file('universe-poster.jpg'));
  await rm(still,{force:true});
  const frame=spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',fileURLToPath(file('universe-background.mp4')),'-vf','scale=960:-2','-frames:v','1',still],{timeout:10000});
  if(frame.status===0)pageBackdrop='<div class="page-backdrop" aria-hidden="true"><img src="/universe-poster.jpg" alt=""></div>';
  else await rm(still,{force:true});
  universeVideo='<div class="combat-sky" aria-hidden="true"><video id="universe-video" data-src="/universe-background.mp4" muted loop playsinline preload="none" tabindex="-1"></video></div>';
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
await publish('index',template.replace('data-sheet-broker=""',`data-sheet-broker="${links.onda||''}"`).replace('<section id="entrance"',video ? '<section id="entrance" class="horizon-loading"' : '<section id="entrance"').replace('<!--horizon-loader-->',video ? '<div class="horizon-loader" role="status" aria-live="polite"><div class="loader-orbit" aria-hidden="true"><div class="loader-pulse"></div><div class="loader-pulse second"></div><img src="/universe-icon.svg" width="72" height="72" alt=""></div><span>Preparing the Universe…</span><div class="loader-indicator" aria-hidden="true"><i></i><i></i><i></i></div></div>' : '').replace('<!--horizon-art-->','<canvas class="sky"></canvas><div class="accretion"><i></i></div>').replace('<!--video-->',video).replace('<!--universe-video-->',universeVideo) .replace('<!--flagship-->',flagship).replace('<!--faction-pledge-->',links.abyss?`<a class="badge-link faction-pledge" href="${links.abyss}">Pledge in the hangar →</a>`:'').replace('<!--products-->',cards).replace('<!--project-faq-->',faqSection()));
await publish('gaming', creatorPage(creatorConfig));
await publish('whitepaper', whitepaperPage(origin));

const stateOptions='AL:Alabama|AK:Alaska|AZ:Arizona|AR:Arkansas|CA:California|CO:Colorado|CT:Connecticut|DE:Delaware|FL:Florida|GA:Georgia|HI:Hawaii|ID:Idaho|IL:Illinois|IN:Indiana|IA:Iowa|KS:Kansas|KY:Kentucky|LA:Louisiana|ME:Maine|MD:Maryland|MA:Massachusetts|MI:Michigan|MN:Minnesota|MS:Mississippi|MO:Missouri|MT:Montana|NE:Nebraska|NV:Nevada|NH:New Hampshire|NJ:New Jersey|NM:New Mexico|NY:New York|NC:North Carolina|ND:North Dakota|OH:Ohio|OK:Oklahoma|OR:Oregon|PA:Pennsylvania|RI:Rhode Island|SC:South Carolina|SD:South Dakota|TN:Tennessee|TX:Texas|UT:Utah|VT:Vermont|VA:Virginia|WA:Washington|WV:West Virginia|WI:Wisconsin|WY:Wyoming'.split('|').map(x=>{const [code,name]=x.split(':');return '<option value="'+code+'">'+name+'</option>';}).join('');
for (const page of ['rewards','sweepstakes','privacy','sheet']) {
  const source = await readFile(file(page+'-template.html'),'utf8');
  await publish(page,source.replaceAll('<!--states-->',stateOptions).replace('<!--page-backdrop-->',pageBackdrop));
}
