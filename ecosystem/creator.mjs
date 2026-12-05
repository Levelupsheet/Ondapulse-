const categories = ['Featured','Arc Raiders','Call of Duty / Warzone','Apex Legends','Battlefield'];
const safe = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
function socialLinks(config) {
  return [['youtube','www.youtube.com','YouTube'],['tiktok','www.tiktok.com','TikTok']].flatMap(([key,host,label])=>{
    if (!config[key]) return [];
    const url=new URL(config[key]);
    if(url.origin!=='https://'+host || !/^\/(?:@[\w.-]+|channel\/[\w-]+)\/?$/.test(url.pathname) || url.username || url.password || url.search || url.hash) throw Error('Invalid creator channel');
    return ['<a class="creator-social" href="'+safe(url.href)+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>'];
  }).join('');
}
function videoCard(v,name) {
  let url;
  if (['youtube','short'].includes(v.type) && /^[\w-]{11}$/.test(v.id)) url='https://www.youtube-nocookie.com/embed/'+v.id;
  else if (v.type==='playlist' && /^[\w-]{10,90}$/.test(v.id)) url='https://www.youtube-nocookie.com/embed/videoseries?list='+v.id;
  else if (v.type==='tiktok' && /^\d{15,25}$/.test(v.id)) url='https://www.tiktok.com/player/v1/'+v.id;
  else throw Error('Invalid creator video');
  if (!v.title) throw Error('Video title required');
  if (!categories.includes(v.category)) throw Error('Invalid creator category');
  const original=['youtube','short'].includes(v.type)?'https://www.youtube.com/watch?v='+v.id:v.type==='playlist'?'https://www.youtube.com/playlist?list='+v.id:null;
  return '<figure class="creator-video '+(['short','tiktok'].includes(v.type)?'vertical':'wide')+'"><div class="video-frame"><iframe loading="lazy" title="'+safe(v.title)+'" src="'+url+'" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></div><figcaption><span class="game-tag">'+safe(v.category)+'</span><strong>'+safe(v.title)+'</strong><span class="creator-byline">'+safe(name)+' · '+(v.type==='short'?'YouTube Short':v.type==='tiktok'?'TikTok':v.type==='playlist'?'Playlist':'YouTube video')+'</span>'+(original?'<a href="'+original+'" target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a>':'')+'</figcaption></figure>';
}
export function creatorPage(config = {}) {
  // Additional public profiles are explicitly configured by the operator.
  // Google login alone never grants a public profile or a publishing role.
  const additional=config.creators??[];
  if(!Array.isArray(additional)||additional.length>2)throw Error('Maximum two additional creators');
  const creators=[{...config,name:'SheeT',owner:true},...additional.map(c=>({...c,owner:false}))];
  const names=new Set();
  for(const c of creators){
    if(typeof c.name!=='string'||!c.name.trim()||c.name.length>60||names.has(c.name.trim().toLowerCase()))throw Error('Invalid or duplicate creator name');
    names.add(c.name.trim().toLowerCase());
    if(c.videos!==undefined&&!Array.isArray(c.videos))throw Error('Invalid creator videos');
  }
  const videos=creators.flatMap(c=>(c.videos||[]).map(v=>({v,name:c.name})));
  // A single clip appears once, in the featured shelf if selected.
  for(const {v} of videos)if(!categories.includes(v.category))throw Error('Invalid creator category');
  const featured=videos.filter(({v})=>v.featured||v.category==='Featured');
  const groups=categories.slice(1).map(category=>({category,items:videos.filter(({v})=>v.category===category&&!v.featured)}));
  const shelves=[{category:'Featured',items:featured},...groups].filter(g=>g.items.length);
  const cards=creators.map(c=>'<article class="creator-profile"><div class="creator-avatar">'+(c.owner?'<img src="/universe-icon.svg" alt="" width="48" height="48">':safe(c.name.trim().slice(0,1).toUpperCase()))+'</div><div class="creator-profile-copy"><span class="creator-byline">'+(c.owner?'Founder · Gaming creator':'Gaming creator')+'</span><h3>'+safe(c.name)+'</h3><div class="creator-follow">'+socialLinks(c)+'</div></div></article>').join('');
  const gameLinks=categories.slice(1).map(c=>'<span class="game-tag">'+safe(c)+'</span>').join('');
  const sections=shelves.map(({category,items})=>'<section class="creator-shelf" id="'+slug(category)+'"><div class="creator-section-head"><div><p class="kicker">'+(category==='Featured'?'Spotlight':'Game highlights')+'</p><h2>'+safe(category)+'</h2></div><span class="creator-count">'+items.length+' '+(items.length===1?'clip':'clips')+'</span></div><div class="creator-video-grid">'+items.map(({v,name})=>videoCard(v,name)).join('')+'</div></section>').join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SheeT Gaming · Creator Corner</title><link rel="icon" href="/universe-icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/universe.css"><script type="module" src="/experience.js"></script></head><body class="creator"><header><a class="brand" data-return href="/#return">← Return to Universe</a><span class="creator-header-label">SheeT Gaming</span></header><main><div class="creator-hero"><div class="creator-hero-copy"><p class="kicker">SheeTy Universe / Creator Corner</p><h1>SheeT <em>Gaming.</em></h1><p>Clutch moments. Insane plays. Unfiltered gaming.</p><a class="enter" href="#'+(featured.length?'featured':'creators')+'">Explore highlights ↘</a></div><div class="creator-hero-art" aria-hidden="true"><span></span><span></span><img src="/universe-icon.svg" width="120" height="120" alt=""></div><div class="creator-game-tags">'+gameLinks+'</div></div><section id="creators" class="creator-roster"><div class="creator-section-head"><div><p class="kicker">The community</p><h2>Meet the creators</h2></div></div><div class="creator-profile-grid">'+cards+'</div></section>'+sections+'</main><footer><span>© 2026 SheeTy Universe. All rights reserved.</span><a href="/#return" data-return>Return to Universe ↗</a></footer><div id="universe-transit" class="horizon-loader transit-loader" role="status" aria-live="polite" hidden><div class="loader-orbit" aria-hidden="true"><div class="loader-pulse"></div><div class="loader-pulse second"></div><img src="/universe-icon.svg" width="72" height="72" alt=""></div><span data-transit-message>Entering your experience…</span><div class="loader-indicator" aria-hidden="true"><i></i><i></i><i></i></div></div></body></html>';
}
