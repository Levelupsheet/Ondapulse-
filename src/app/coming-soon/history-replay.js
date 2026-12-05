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
 let rows=snapshots.slice(),frames=values(rows),current=frames.length-1,timer;
 function render(index){
  current=index; const frame=frames[index];slider.value=index;
  root.querySelector('#replay-date').textContent=frame.date;
  root.querySelector('#replay-total').textContent=money.format(frame.values.reduce((a,b)=>a+b,0));
  root.querySelectorAll('[data-value]').forEach((el,i)=>el.textContent=money.format(frame.values[i]));
  root.querySelectorAll('[data-price]').forEach((el,i)=>el.textContent=frame.prices[i]===null?'Not yet purchased':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:6}).format(frame.prices[i])+' / coin');
  const max=Math.max(...frames.flatMap(f=>f.values)),min=Math.min(...frames.flatMap(f=>f.values));
  const start=Date.parse(frames[0].date),end=Date.parse(frames.at(-1).date);
  paths.forEach((p,i)=>{p.setAttribute('stroke',colors[i]);p.setAttribute('points',frames.slice(0,index+1).map(f=>[10+580*(Date.parse(f.date)-start)/(end-start),145-130*(Math.log(f.values[i])-Math.log(min))/Math.max(.001,Math.log(max)-Math.log(min))].join(',')).join(' '));});
 }
 function stop(){clearInterval(timer);timer=undefined;button.textContent='Replay history';}
 function play(){stop();render(0);if(reduced.matches){render(frames.length-1);return;}button.textContent='Pause replay';timer=setInterval(()=>{if(current>=frames.length-1){stop();return;}render(current+1);},950);}
 button.addEventListener('click',()=>timer?stop():play());slider.addEventListener('input',()=>{stop();render(Number(slider.value));});
 reduced.addEventListener('change',()=>{if(reduced.matches){stop();render(frames.length-1);}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 slider.max=frames.length-1;render(current);
 const video=document.querySelector('#onda-background');
 if(video&&!reduced.matches&&!navigator.connection?.saveData){video.src=video.dataset.src;video.play().catch(()=>{});}
 reduced.addEventListener('change',()=>{if(reduced.matches){video?.pause();video?.removeAttribute('src');video?.load();}});
 fetch('/api/market',{cache:'no-store',signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():null).then(data=>{
  const point=cachedPoint(data);if(!point)return;
  stop();rows.push(point.row);frames=values(rows);slider.max=frames.length-1;render(frames.length-1);
  root.querySelector('#replay-freshness').textContent='Latest cached market snapshot refresh: '+point.timestamp+' (not live)';
 }).catch(()=>{}).finally(()=>{if(!document.hidden&&!reduced.matches)play();});
}
