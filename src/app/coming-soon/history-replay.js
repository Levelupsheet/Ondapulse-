// Selected public historical reference points, not a continuous price feed.
export const snapshots=[
 ['2013-10-04',129.01,null,.009873],
 ['2015-08-08',261,.7533,.008476],
 ['2017-12-31',14156.44,756.73,2.3006],
 ['2018-12-31',3742.70,133.37,.3527],
 ['2020-12-30',28840.95,751.62,.2118],
 ['2022-11-20',16291.83,1142.47,.3619],
 ['2024-12-31',93429.20,3332.53,2.0801],
 ['2025-12-31',87508.83,2967.04,1.8400]
];
export const symbols=['BTC','ETH','XRP'];
export function values(rows){
 const base=symbols.map((_,i)=>rows.find(r=>Number.isFinite(r[i+1])&&r[i+1]>0)?.[i+1]);
 return rows.map(r=>({date:r[0],values:base.map((b,i)=>r[i+1]===null?50:50*r[i+1]/b),prices:r.slice(1)}));
}
// Interpolate for presentation only; the stored historical samples remain unchanged.
export function interpolatedFrame(frames,position){
 const pos=Math.max(0,Math.min(frames.length-1,position));
 const i=Math.floor(pos),fraction=pos-i,a=frames[i],b=frames[Math.min(i+1,frames.length-1)];
 if(!fraction)return {...a,sampled:true};
 const lerp=(x,y)=>x+(y-x)*fraction;
 return {date:new Date(lerp(Date.parse(a.date),Date.parse(b.date))).toISOString().slice(0,10),
  values:a.values.map((v,j)=>lerp(v,b.values[j])),
  prices:a.prices.map((v,j)=>v===null||b.prices[j]===null?null:lerp(v,b.prices[j])),sampled:false};
}
export function cachedPoint(snapshot,now=Date.now()){
 if(snapshot?.mode!=='snapshot'||!Array.isArray(snapshot.assets))return null;
 const timestamp=snapshot.cryptoAt||snapshot.generatedAt;
 const ms=Date.parse(timestamp);
 if(!Number.isFinite(ms)||ms>now+60000||ms<=Date.parse(snapshots.at(-1)[0]))return null;
 const prices=symbols.map(symbol=>snapshot.assets.find(a=>a.id==='crypto:'+symbol&&a.market==='crypto'&&Number.isFinite(a.price)&&a.price>0)?.price);
 return prices.every(p=>p>0)?{row:[new Date(ms).toISOString().slice(0,10),...prices],timestamp}:null;
}
const root=typeof document!=='undefined'&&document.querySelector('#history-replay');
if(root){
 const money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
 const colors=['#f6b35c','#65e7dc','#a6a1ff'];
 const chart=root.querySelector('svg'), paths=Array.from(chart.querySelectorAll('polyline'));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const button=root.querySelector('#replay-toggle'),slider=root.querySelector('#replay-step');
 let rows=snapshots.slice(),frames=values(rows),current=frames.length-1,animation=null,last=0,lastPaint=0,started=false,visible=false,userControlled=false;
 const priceMoney=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:6});
 function render(position){
  current=position; const frame=interpolatedFrame(frames,position);slider.value=position;
  root.querySelector('#replay-date').textContent=frame.date;
  root.querySelector('#replay-date-label').textContent=frame.sampled?'Snapshot date':'Interpolated date';
  root.querySelector('#replay-total').textContent=money.format(frame.values.reduce((a,b)=>a+b,0));
  root.querySelectorAll('[data-value]').forEach((el,i)=>el.textContent=money.format(frame.values[i]));
  root.querySelectorAll('[data-price]').forEach((el,i)=>el.textContent=frame.prices[i]===null?'Not yet purchased':(frame.sampled?'':'≈ ')+priceMoney.format(frame.prices[i])+' / coin');
  const max=Math.max(...frames.flatMap(f=>f.values)),min=Math.min(...frames.flatMap(f=>f.values));
  const start=Date.parse(frames[0].date),end=Date.parse(frames.at(-1).date);
  const shown=frames.slice(0,Math.floor(position)+1);
  if(!frame.sampled)shown.push(frame);
  paths.forEach((p,i)=>{p.setAttribute('stroke',colors[i]);p.setAttribute('points',shown.map(f=>[10+580*(Date.parse(f.date)-start)/(end-start),145-130*(Math.log(f.values[i])-Math.log(min))/Math.max(.001,Math.log(max)-Math.log(min))].join(',')).join(' '));});
 }
 function stop(){if(animation!==null)cancelAnimationFrame(animation);animation=null;button.textContent=current>=frames.length-1?'Replay history':'Resume replay';}
 function step(now){
  if(!last){last=now;lastPaint=now;animation=requestAnimationFrame(step);return;}
  // A complete replay takes about 14 seconds, no matter how many samples are available.
  const next=Math.min(frames.length-1,current+(now-last)*(frames.length-1)/14000);
  if(now-lastPaint>=32||next>=frames.length-1){render(next);last=now;lastPaint=now;}
  if(next>=frames.length-1){stop();return;}
  animation=requestAnimationFrame(step);
 }
 function play(restart=false){stop();if(reduced.matches){render(frames.length-1);stop();return;}if(restart||current>=frames.length-1)render(0);last=0;lastPaint=0;button.textContent='Pause replay';animation=requestAnimationFrame(step);}
 function autoPlay(){if(visible&&started&&!userControlled&&!document.hidden&&!reduced.matches){userControlled=true;play(true);}}
 button.addEventListener('click',()=>{userControlled=true;animation!==null?stop():play();});slider.addEventListener('input',()=>{userControlled=true;stop();render(Number(slider.value));stop();});
 reduced.addEventListener('change',()=>{if(reduced.matches){stop();render(frames.length-1);stop();}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 slider.max=frames.length-1;render(current);
 if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);autoPlay();},{threshold:0.15});observer.observe(root);}else visible=true;
 const video=document.querySelector('#onda-background');
 if(video&&!reduced.matches&&!navigator.connection?.saveData){video.src=video.dataset.src;video.play().catch(()=>{});}
 reduced.addEventListener('change',()=>{if(reduced.matches){video?.pause();video?.removeAttribute('src');video?.load();}});
 fetch('/api/market',{cache:'no-store',signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():null).then(data=>{
  if(data?.mode==='snapshot'&&Array.isArray(data.assets)){
   // Only replace the reference quotes with a matched, newer complete cache.
   const referenceTime=Date.parse('2026-12-05T13:59:00Z'),stamp=data.cryptoAt||data.generatedAt,ms=Date.parse(stamp);
   const watch=['BTC','ETH'].map(symbol=>data.assets.find(a=>a.id==='crypto:'+symbol&&a.market==='crypto'&&Number.isFinite(a.price)&&a.price>0&&Number.isFinite(a.change)));
   if(ms>referenceTime&&ms<=Date.now()+60000&&watch.every(Boolean)){
    watch.forEach(a=>{document.querySelector('[data-market-price="'+a.id.split(':')[1]+'"]').textContent=priceMoney.format(a.price);const change=document.querySelector('[data-market-change="'+a.id.split(':')[1]+'"]');change.textContent=(a.change>=0?'+':'')+a.change.toFixed(2)+'% / 24h';change.className=a.change>=0?'positive':'negative';});
    document.querySelector('#market-reference').textContent='Cached market snapshot · '+stamp+' · not streaming';
    document.querySelector('.market-real').closest('.feature-demo').querySelector('.demo-title span').textContent='Cached';
   }
  }
  const point=cachedPoint(data);if(!point)return;
  if(userControlled)return;stop();rows.push(point.row);frames=values(rows);slider.max=frames.length-1;render(frames.length-1);stop();
  root.querySelector('#replay-freshness').textContent='Latest cached market snapshot refresh: '+point.timestamp+' (not live)';
 }).catch(()=>{}).finally(()=>{started=true;autoPlay();});
}
