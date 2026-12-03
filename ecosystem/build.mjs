import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {products,services,educationLauncher,productLauncher} from './registry.mjs';
import {creatorPage} from './creator.mjs';
const file = name => new URL(name,import.meta.url);
const env = process.env;
const links = {
  onda:productLauncher('onda',env.ONDA_LAUNCH_ORIGIN),
  cheat:educationLauncher(env.PORTAL_ORIGIN || 'http://localhost',env.EDUCATION_ORIGIN || 'https://www.sheethole.net'),
  abyss:productLauncher('abyss',env.ABYSS_LAUNCH_ORIGIN),gaming:'/gaming.html'
};
const cards = products.map(p=>`<article class="card ${p.id}"><div class="scene" aria-hidden="true"><canvas data-scene="${p.id}"></canvas></div><div class="copy"><p class="kicker">${p.role}</p><h3><button type="button" class="preview-open" aria-haspopup="dialog" data-preview="${p.preview}">${p.name}</button></h3><p>${p.tagline}</p>${links[p.id]?`<a class="launch" href="${links[p.id]}">${p.action} <span>↗</span></a>`:`<small>${p.status}</small>`}</div></article>`).join('');
let video='';
if (env.PORTAL_APPROVED_VIDEO) {
  if(env.PORTAL_VIDEO_RIGHTS_VERIFIED!=='true') throw Error('Video rights verification required');
  await copyFile(env.PORTAL_APPROVED_VIDEO,file('horizon.mp4'));
  video='<video id="horizon-video" data-src="/horizon.mp4" muted loop playsinline preload="none"></video>';
}
const signInLinks = [
  links.onda && `<a href="${links.onda}account.html">OndaSheeT account ↗</a>`,
  links.cheat && `<a href="${links.cheat}api/auth/google/start">CheaTSheeT Google sign-in ↗</a>`
].filter(Boolean).join(' ');
const template=await readFile(file('template.html'),'utf8');
await writeFile(file('index.html'),template.replace('<!--video-->',video).replace('<!--products-->',cards).replace('<!--services-->',services.map(([name,info])=>`<details><summary>${name}</summary><p>${info}</p>${name==='SheeT ID' ? '<div class="account-links">'+signInLinks+'</div>' : ''}</details>`).join('')));
await writeFile(file('gaming.html'),creatorPage(JSON.parse(env.PORTAL_CREATOR_JSON || '{}')));
