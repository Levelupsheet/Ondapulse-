import {readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {products,services,educationLauncher,productLauncher} from './registry.mjs';
import {creatorPage} from './creator.mjs';
import {faqSection,whitepaperPage} from './whitepaper.mjs';
const file = name => new URL(name,import.meta.url);
const env = process.env;
const links = {
  onda:productLauncher('onda',env.ONDA_LAUNCH_ORIGIN),
  cheat:educationLauncher(env.PORTAL_ORIGIN || 'http://localhost',env.EDUCATION_ORIGIN || 'https://www.sheethole.net'),
  abyss:productLauncher('abyss',env.ABYSS_LAUNCH_ORIGIN),gaming:'/gaming.html'
};
const cards = products.map(p=>`<article class="card ${p.id}"><div class="scene" aria-hidden="true"><canvas data-scene="${p.id}"></canvas></div><div class="copy"><p class="kicker">${p.role}</p><h3><button type="button" class="preview-open" aria-haspopup="dialog" data-preview="${p.preview}">${p.name}</button></h3><p>${p.tagline}</p>${links[p.id]?`<a class="launch" href="${p.id==='cheat' ? links[p.id]+'dashboard' : links[p.id]}">${p.action} <span>↗</span></a>`:`<small>${p.status}</small>`}</div></article>`).join('');
let video='';
if (env.PORTAL_APPROVED_VIDEO) {
  if(env.PORTAL_VIDEO_RIGHTS_VERIFIED!=='true') throw Error('Video rights verification required');
  await copyFile(env.PORTAL_APPROVED_VIDEO,file('horizon.mp4'));
  // Derive a still from the same authorized video if ffmpeg is available.
  const poster=fileURLToPath(file('horizon-poster.jpg'));
  await rm(poster,{force:true});
  const frame=spawnSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',fileURLToPath(file('horizon.mp4')),'-vf','scale=960:-2','-frames:v','1',poster],{timeout:10000});
  const posterAttr=frame.status===0?' poster="/horizon-poster.jpg"':'';
  if(!posterAttr)await rm(poster,{force:true});
  video=(posterAttr?'<img id="horizon-poster" src="/horizon-poster.jpg" alt="" aria-hidden="true">':'<canvas id="horizon-still" aria-hidden="true"></canvas>')+'<video id="horizon-video" data-src="/horizon.mp4" autoplay muted loop playsinline webkit-playsinline preload="auto"'+posterAttr+' aria-hidden="true" tabindex="-1"></video>';
}
let universeVideo='';
if (env.PORTAL_UNIVERSE_VIDEO) {
  if(env.PORTAL_UNIVERSE_VIDEO_RIGHTS_VERIFIED!=='true') throw Error('Universe video rights verification required');
  await copyFile(env.PORTAL_UNIVERSE_VIDEO,file('universe-background.mp4'));
  universeVideo='<div class="universe-backdrop" aria-hidden="true"><video id="universe-video" data-src="/universe-background.mp4" muted loop playsinline preload="none" tabindex="-1"></video></div>';
}
const signInLinks = [
  links.onda && `<a class="sheet-central-login" href="${links.onda}api/auth/google?return=universe"><span class="provider-g" aria-hidden="true">G</span> <span>Continue with Google</span><span aria-hidden="true">↗</span></a>`,
  '<button class="provider-option" type="button" disabled><span class="provider-icon" aria-hidden="true">𝕏</span><span><strong>X / Twitter</strong><small>Coming soon</small></span><span aria-hidden="true">🔒</span></button>',
  '<button class="provider-option" type="button" disabled><span class="provider-icon" aria-hidden="true">●</span><span><strong>Apple</strong><small>Coming soon</small></span><span aria-hidden="true">🔒</span></button>'
].filter(Boolean).join(' ');
const rewardOptions=[
 links.abyss&&`<article class="reward-card"><div class="reward-icon abyss-reward">◈</div><div><strong>Ship respin</strong><small>Unlock another ship in SheeTy Abyss</small><b>500 SP</b></div><a href="${links.abyss}api/sheet/login">Open Abyss ↗</a></article>`,
 links.cheat&&`<article class="reward-card"><div class="reward-icon cheat-reward">◇</div><div><strong>Full test bank</strong><small>Unlock repeat full timed tests in CheaTSheeT</small><b>20 SP</b></div><a href="${links.cheat}api/auth/sheet/start">Open CheaTSheeT ↗</a></article>`
].filter(Boolean).join('');
const creatorConfig=JSON.parse(env.PORTAL_CREATOR_JSON || '{}');
if(!Array.isArray(creatorConfig.videos))creatorConfig.videos=[];
const arcClip=creatorConfig.videos.find(v=>v.id==='6FOUe6u3dUA');
if(arcClip)Object.assign(arcClip,{type:'short',category:'Arc Raiders',featured:true});
else creatorConfig.videos.unshift({type:'short',id:'6FOUe6u3dUA',title:'Arc Raiders · SheeT Gaming',category:'Arc Raiders',featured:true});
const template=await readFile(file('template.html'),'utf8');
await writeFile(file('index.html'),template.replace('<!--login-options-->',signInLinks).replace('<!--reward-options-->',rewardOptions).replace('data-sheet-broker=""',`data-sheet-broker="${links.onda||''}"`).replace('<section id="entrance"',video ? '<section id="entrance" class="horizon-loading"' : '<section id="entrance"').replace('<!--horizon-loader-->',video ? '<div class="horizon-loader" role="status" aria-live="polite"><div class="loader-orbit" aria-hidden="true"><div class="loader-pulse"></div><div class="loader-pulse second"></div><img src="/universe-icon.svg" width="72" height="72" alt=""></div><span>Preparing the Universe…</span><div class="loader-indicator" aria-hidden="true"><i></i><i></i><i></i></div></div>' : '').replace('<!--horizon-art-->',video ? '' : '<canvas class="sky"></canvas><div class="accretion"><i></i></div>').replace('<!--video-->',video).replace('<!--universe-video-->',universeVideo).replace('<!--products-->',cards).replace('<!--project-faq-->',faqSection()).replace('<!--services-->',services.map(([name,info])=>`<details${name==='$SheeT' ? ' id="sheet-token"' : ''}><summary>${name}</summary><p>${info}</p>${name==='SheeT Wallet & Rewards' ? '<button type="button" class="service-rewards" data-rewards-open>Browse SP rewards ↗</button>' : ''}${name==='$SheeT' ? '<div class="token-contract"><strong>Contract address (CA)</strong><span class="token-coming-soon">Coming soon</span></div>' : ''}</details>`).join('')));
await writeFile(file('gaming.html'),creatorPage(creatorConfig));


await writeFile(file('whitepaper.html'),whitepaperPage(env.PORTAL_ORIGIN || 'https://www.sheethole.net'));

const rewards=await readFile(file('rewards-template.html'),'utf8');
await writeFile(file('rewards.html'),rewards.replaceAll('<!--broker-->',links.onda||'').replaceAll('<!--abyss-->',links.abyss||'').replaceAll('<!--cheat-->',links.cheat||''));
