const categories = ['Featured','Call of Duty / Warzone','Apex Legends','Battlefield'];
const safe = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function creatorPage(config = {}) {
  const follow = [];
  for (const [key, host, label] of [['youtube','www.youtube.com','Subscribe on YouTube'],['tiktok','www.tiktok.com','Follow on TikTok']]) {
    if (!config[key]) continue;
    const url = new URL(config[key]);
    if (url.origin !== 'https://'+host || !/^\/(?:@[\w.-]+|channel\/[\w-]+)\/?$/.test(url.pathname) || url.username || url.password || url.search || url.hash) throw Error('Invalid creator channel');
    follow.push('<a class="enter" href="'+url.origin+url.pathname+'">'+label+' ↗</a>');
  }
  const groups = categories.map(category => {
    const items = (config.videos || []).filter(v => v.category === category).map(v => {
      let url;
      if (['youtube','short'].includes(v.type) && /^[\w-]{11}$/.test(v.id)) url='https://www.youtube-nocookie.com/embed/'+v.id;
      else if (v.type==='playlist' && /^[\w-]{10,90}$/.test(v.id)) url='https://www.youtube-nocookie.com/embed/videoseries?list='+v.id;
      else if (v.type==='tiktok' && /^\d{15,25}$/.test(v.id)) url='https://www.tiktok.com/player/v1/'+v.id;
      else throw Error('Invalid creator video');
      if (!v.title) throw Error('Video title required');
      const original=['youtube','short'].includes(v.type)?'https://www.youtube.com/watch?v='+v.id:v.type==='playlist'?'https://www.youtube.com/playlist?list='+v.id:null;
      return '<figure class="'+(['short','tiktok'].includes(v.type)?'vertical':'wide')+'"><iframe loading="lazy" title="'+safe(v.title)+'" src="'+url+'" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe><figcaption>'+safe(v.title)+'</figcaption>'+(original?'<a href="'+original+'" target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a>':'')+'</figure>';
    });
    return '<section'+(category==='Featured'?' class="featured"':'')+'><h2>'+category+'</h2>'+(items.length?'<div class="carousel">'+items.join('')+'</div>':'<p>Highlights coming soon.</p>')+'</section>';
  });
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SheeT Gaming · Creator Corner</title><link rel="icon" href="/universe-icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/universe.css"><script type="module" src="/experience.js"></script></head><body class="creator"><header><a class="brand" data-return href="/#return">← Return to Universe</a></header><main><div class="creator-hero"><p class="kicker">Creator Corner · Video highlights</p><h1>SheeT Gaming</h1><p>Clutch moments. Insane plays. Unfiltered gaming.</p>'+follow.join(' ')+'</div>'+groups[0]+'<div class="category-list">'+groups.slice(1).join('')+'</div>'+'</main><footer><span>© 2026 SheeTy Universe. All rights reserved.</span></footer><div id="universe-transit" class="horizon-loader transit-loader" role="status" aria-live="polite" hidden><div class="loader-orbit" aria-hidden="true"><div class="loader-pulse"></div><div class="loader-pulse second"></div><img src="/universe-icon.svg" width="72" height="72" alt=""></div><span data-transit-message>Entering your experience…</span><div class="loader-indicator" aria-hidden="true"><i></i><i></i><i></i></div></div></body></html>';
}
