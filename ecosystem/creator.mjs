const categories = ['Call of Duty / Warzone','Apex Legends','Battlefield'];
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
      return '<figure class="'+(['short','tiktok'].includes(v.type)?'vertical':'wide')+'"><iframe loading="lazy" title="'+safe(v.title)+'" src="'+url+'" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe><figcaption>'+safe(v.title)+'</figcaption></figure>';
    });
    return '<section><h2>'+category+'</h2>'+(items.length?'<div class="carousel">'+items.join('')+'</div>':'<p>Highlights coming soon.</p>')+'</section>';
  });
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SheeT Gaming · Creator Corner</title><link rel="stylesheet" href="/universe.css"><script type="module" src="/experience.js"></script></head><body class="creator"><header><a class="brand" data-return href="/#universe">← Return to Universe</a></header><main><p class="kicker">Creator Corner</p><h1>SheeT Gaming</h1><p>Clutch moments. Insane plays. Unfiltered gaming.</p>'+follow.join(' ')+groups.join('')+'</main></body></html>';
}
