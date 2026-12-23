import {readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from "node:crypto";
import {games,products,futureExperiences,services,productLauncher} from './registry.mjs';
import {creatorPage} from './creator.mjs';
import {faqSection,whitepaperPage} from './whitepaper.mjs';
const file = name => new URL(name,import.meta.url);
const env = process.env;
const links = {
  onda:productLauncher('onda',env.ONDA_LAUNCH_ORIGIN),
  abyss:productLauncher('abyss',env.ABYSS_LAUNCH_ORIGIN),gaming:'/gaming.html',quantum:'/quantum'
};
const destinations = [...products, ...futureExperiences, ...games].filter(p => p.id !== 'nexus');
const cards = destinations.map(p=>`<article id="destination-${p.id}" class="card ${p.id}"><div class="scene" aria-hidden="true"><canvas data-scene="${p.id}"></canvas></div><div class="copy"><p class="kicker">${p.role}</p><h3><button type="button" class="preview-open" aria-haspopup="dialog" data-preview="${p.preview}">${p.name}</button></h3><p>${p.tagline}</p>${links[p.id]?`<a class="launch" href="${links[p.id]}">${p.action} <span>↗</span></a>`:`<small>${p.status}</small>`}</div></article>`).join('');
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
const signInLinks = [
  links.onda && `<a class="sheet-central-login" href="${links.onda}api/auth/google?return=universe"><span class="provider-g" aria-hidden="true">G</span> <span>Continue with Google</span><span aria-hidden="true">↗</span></a>`,
  '<button class="provider-option" type="button" disabled><span class="provider-icon" aria-hidden="true">𝕏</span><span><strong>X / Twitter</strong><small>Coming soon</small></span><span aria-hidden="true">🔒</span></button>',
  '<button class="provider-option" type="button" disabled><span class="provider-icon" aria-hidden="true">●</span><span><strong>Apple</strong><small>Coming soon</small></span><span aria-hidden="true">🔒</span></button>'
].filter(Boolean).join(' ');
const creatorConfig=JSON.parse(env.PORTAL_CREATOR_JSON || '{}');
if(!Array.isArray(creatorConfig.videos))creatorConfig.videos=[];
const arcClip=creatorConfig.videos.find(v=>v.id==='6FOUe6u3dUA');
if(arcClip)Object.assign(arcClip,{type:'short',category:'Arc Raiders',featured:true});
else creatorConfig.videos.unshift({type:'short',id:'6FOUe6u3dUA',title:'Arc Raiders · SheeT Gaming',category:'Arc Raiders',featured:true});
const template=await readFile(file('template.html'),'utf8');
await writeFile(file('index.html'),template.replaceAll('<!--play-abyss-->',links.abyss || '/#destination-abyss').replace('<!--login-options-->',signInLinks).replace('data-sheet-broker=""',`data-sheet-broker="${links.onda||''}"`).replace('<section id="entrance"',video ? '<section id="entrance" class="horizon-loading"' : '<section id="entrance"').replace('<!--horizon-loader-->',video ? '<div class="horizon-loader" role="status" aria-live="polite"><div class="loader-orbit" aria-hidden="true"><div class="loader-pulse"></div><div class="loader-pulse second"></div><img src="/universe-icon.svg" width="72" height="72" alt=""></div><span>Preparing the Universe…</span><div class="loader-indicator" aria-hidden="true"><i></i><i></i><i></i></div></div>' : '').replace('<!--horizon-art-->','<canvas class="sky"></canvas><div class="accretion"><i></i></div>').replace('<!--video-->',video).replace('<!--universe-video-->',universeVideo).replace('<!--orbit-nodes-->',destinations.map(p=>`<a class="orbit-node orbit-${p.id}" href="#destination-${p.id}"><i aria-hidden="true"></i><span>${p.name}</span></a>`).join('')).replace('<!--products-->',cards).replace('<!--project-faq-->',faqSection()).replace('<!--services-->',services.map(([name,info])=>`<details${name==='$SheeT' ? ' id="sheet-token"' : ''}><summary>${name}</summary><p>${info}</p>${name==='SheeT Wallet & Rewards' ? '<button type="button" class="service-rewards" data-rewards-open>Browse SP rewards ↗</button>' : ''}${name==='$SheeT' ? '<div class="token-contract"><strong>Contract address (CA)</strong><code>0xe2a762499bC8553C9103314d19D4a16a8A9aCccc</code><a href="/sheet.html">Token transparency ↗</a></div>' : ''}</details>`).join('')));
await writeFile(file('gaming.html'),creatorPage(creatorConfig));


await writeFile(file('whitepaper.html'),whitepaperPage(env.PORTAL_ORIGIN || 'https://www.sheethole.net'));

const rewards=await readFile(file('rewards-template.html'),'utf8');
await writeFile(file('rewards.html'),rewards.replace('<!--page-backdrop-->',pageBackdrop).replaceAll('<!--broker-->',links.onda||'').replaceAll('<!--abyss-->',links.abyss||''));


const payTemplate=await readFile(file('pay.html'),'utf8');
const bundles=[[100,199],[300,499],[650,999],[1400,1999],[4000,4999]];
await writeFile(file('pay.html'),payTemplate.replace('<!--staging-pay-->',env.PORTAL_ORIGIN==='https://www-staging.sheethole.net'?'1':'0').replace('<!--bundles-->',bundles.map(([points,cents])=>`<article class="pay-panel"><small>SP bundle</small><strong>${points.toLocaleString('en-US')} SP</strong><p>$${(cents/100).toFixed(2)} USD · PayPal</p><p>${Math.floor(points*1.2).toLocaleString('en-US')} SP with SHEET</p><button data-pay-points="${points}" disabled>PayPal · Unavailable</button><button disabled>SHEET · Unavailable</button></article>`).join('')));

const stateOptions='AL:Alabama|AK:Alaska|AZ:Arizona|AR:Arkansas|CA:California|CO:Colorado|CT:Connecticut|DE:Delaware|FL:Florida|GA:Georgia|HI:Hawaii|ID:Idaho|IL:Illinois|IN:Indiana|IA:Iowa|KS:Kansas|KY:Kentucky|LA:Louisiana|ME:Maine|MD:Maryland|MA:Massachusetts|MI:Michigan|MN:Minnesota|MS:Mississippi|MO:Missouri|MT:Montana|NE:Nebraska|NV:Nevada|NH:New Hampshire|NJ:New Jersey|NM:New Mexico|NY:New York|NC:North Carolina|ND:North Dakota|OH:Ohio|OK:Oklahoma|OR:Oregon|PA:Pennsylvania|RI:Rhode Island|SC:South Carolina|SD:South Dakota|TN:Tennessee|TX:Texas|UT:Utah|VT:Vermont|VA:Virginia|WA:Washington|WV:West Virginia|WI:Wisconsin|WY:Wyoming'.split('|').map(x=>{const [code,name]=x.split(':');return '<option value="'+code+'">'+name+'</option>';}).join('');
await writeFile(file('sweepstakes.html'),(await readFile(file('sweepstakes-template.html'),'utf8')).replace('<!--page-backdrop-->',pageBackdrop).replaceAll('<!--states-->',stateOptions).replaceAll('<!--broker-->',links.onda||''));

// Apply the shared header to the generated documents in the isolated portal build.
import {navigation} from './navigation.mjs';
for (const name of ['index','gaming','pay','rewards','sweepstakes','privacy','whitepaper','sheet']) {
  const page = name + '.html';
  const html = await readFile(file(page), 'utf8');
  await writeFile(file(page), navigation(html,page,links.abyss));
}
