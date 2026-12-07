(async()=>{
 const status=document.getElementById('sheet-market-status'),values=document.getElementById('sheet-market-values');
 try{
  const r=await fetch('/api/sheet-market');if(!r.ok)throw Error();
  const d=await r.json();if(d.status!=='indicative')throw Error();
  status.textContent='DEX Screener · observed '+new Date(d.observedAt).toLocaleString()+' · '+d.dex;
  const money=v=>v==null?'Unavailable':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumSignificantDigits:6}).format(v);
  for(const [label,value] of [['Price',money(d.priceUsd)],['Liquidity',money(d.liquidityUsd)],['24h volume',money(d.volume24h)],['Market cap',money(d.marketCap)],['24h change',d.change24h==null?'Unavailable':d.change24h+'%'],['24h buys / sells',d.buys24h==null||d.sells24h==null?'Unavailable':d.buys24h+' / '+d.sells24h]]){
   const item=document.createElement('div'),small=document.createElement('small'),strong=document.createElement('strong');small.textContent=label;strong.textContent=value;item.append(small,strong);values.append(item);
  }
 }catch{status.textContent='Market data unavailable. No price is assumed.';}
})();
