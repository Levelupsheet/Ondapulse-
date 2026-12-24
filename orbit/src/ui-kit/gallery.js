// Gallery for the UI kit. Review tool only; not shipped in any game bundle.
import {ICONS,ICON_META,icon} from './icons.js'
import {hydrate,radial,openSheet,closeSheet,bindTabs} from './kit.js'

const $=(s,r=document)=>r.querySelector(s)
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}

// Placeholders: <span data-icon="hull" data-size="20" data-title="Hull"> and <span data-radial="shield" …>
for(const n of document.querySelectorAll('[data-radial]')){
 const d=n.dataset
 n.outerHTML=radial(d.radial,{value:Number(d.value??1),level:Number(d.level||0),max:Number(d.max||0),count:d.count===undefined?null:Number(d.count),label:d.label||'',tone:d.tone||'',size:d.size||''})
}
for(const n of document.querySelectorAll('span[data-icon]')){
 const d=n.dataset,extra=n.className
 n.outerHTML=icon(d.icon,{size:Number(d.size||24),title:d.title||'',className:extra})
}

// Tokens, read from the stylesheet text so the page cannot fall behind the file.
const css=await (await fetch(new URL('./tokens.css',import.meta.url))).text()
const root=css.slice(css.indexOf(':root{'),css.indexOf('\n}',css.indexOf(':root{')))
const tokens=[...root.matchAll(/(--ak-[a-z0-9-]+)\s*:\s*([^;]+);/g)].map(m=>[m[1],m[2].trim()])
const live=getComputedStyle(document.documentElement)
const isColour=(k,v)=>/^(#|rgba?\()/.test(v)||(/^var\(/.test(v)&&/accent$|accent-ink$/.test(k))
const swatches=$('#swatches'),scales=$('#scales')
for(const [k,v] of tokens){
 const card=el('div','gx-swatch'),chip=el('span','gx-swatch__chip')
 if(isColour(k,v)){chip.style.setProperty('background',`var(${k})`);card.append(chip,el('span','gx-swatch__name',k.slice(5)),el('span','gx-swatch__value',v));swatches.append(card)}
 else{card.classList.add('gx-swatch--plain');card.append(el('span','gx-swatch__name',k.slice(5)),el('span','gx-swatch__value',v.length>44?v.slice(0,42)+'…':v));scales.append(card)}
}

// Contrast of each text role against the panel fill (and against the fill laid over a white scene).
const parse=c=>{const m=c.match(/[\d.]+/g).map(Number);return{r:m[0],g:m[1],b:m[2],a:m[3]===undefined?1:m[3]}}
const probe=el('span');document.body.append(probe)
const rgb=name=>{probe.style.setProperty('color',`var(${name})`);return parse(getComputedStyle(probe).color)}
const lum=({r,g,b})=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)}
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const over=(top,under)=>({r:top.r*top.a+under.r*(1-top.a),g:top.g*top.a+under.g*(1-top.a),b:top.b*top.a+under.b*(1-top.a),a:1})
const white={r:255,g:255,b:255,a:1},solid=rgb('--ak-solid')
const glassWorst=over(rgb('--ak-glass'),white),strongWorst=over(rgb('--ak-glass-strong'),white)
const roles=[['Ink (titles, values)','--ak-ink',4.5],['Subtle (body)','--ak-subtle',4.5],['Dim (labels)','--ak-dim',4.5],['Ice (links, quiet buttons)','--ak-ice',4.5],['Player cyan','--ak-player',4.5],['Hostile','--ak-hostile',4.5],['Warning','--ak-warning',4.5],['Heal','--ak-heal',4.5],['Shield','--ak-shield',4.5],['Ammo','--ak-ammo',4.5],['XP','--ak-xp',4.5],['Rarity common','--ak-rarity-common',4.5],['Rarity uncommon','--ak-rarity-uncommon',4.5],['Rarity rare','--ak-rarity-rare',4.5],['Rarity epic','--ak-rarity-epic',4.5],['Rarity legendary','--ak-rarity-legendary',4.5],['The Concord','--ak-concord',4.5],['The Dominion','--ak-dominion',4.5]]
const tbody=$('#contrast tbody'),report=[]
const row=(label,fg,bg,bgName,need)=>{
 const r=ratio(fg,bg),tr=el('tr'),sample=el('td','gx-sample','Cargo 2 / 4')
 sample.style.setProperty('color',`rgb(${fg.r},${fg.g},${fg.b})`);sample.style.setProperty('background',`rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`)
 tr.append(el('td','',label+' on '+bgName),sample,el('td','gx-r ak-num',r.toFixed(2)),el('td',r>=need?'gx-pass':'gx-fail',r>=need?'Pass':'Fail'))
 tbody.append(tr);report.push({label,bg:bgName,ratio:Number(r.toFixed(2)),pass:r>=need})
}
for(const [label,name,need] of roles)row(label,rgb(name),solid,'panel',need)
for(const [label,name,need] of roles.slice(0,3)){row(label,rgb(name),glassWorst,'glass over white',need);row(label,rgb(name),strongWorst,'strong glass over white',need)}
row('Primary button ink',rgb('--ak-player-ink'),rgb('--ak-player'),'player cyan',4.5)
row('Concord button ink',rgb('--ak-concord-ink'),rgb('--ak-concord'),'Concord',4.5)
row('Dominion button ink',rgb('--ak-dominion-ink'),rgb('--ak-dominion'),'Dominion',4.5)
row('Danger button text',{r:255,g:217,b:220,a:1},over({...rgb('--ak-danger'),a:.13},solid),'danger fill',4.5)
probe.remove()
window.__akContrast=report

// Icon grid, grouped
const groups={flight:'Flight weapons and power-ups',hud:'HUD stats',ground:'Ground abilities and actions',race:'Race items',item:'Item types',faction:'Factions',rarity:'Rarity shapes',control:'Controls',nav:'Navigation'}
const host=$('#icon-groups')
for(const [g,title] of Object.entries(groups)){
 const names=Object.keys(ICONS).filter(k=>ICON_META[k][0]===g)
 host.append(el('h3','ak-label gx-group',title+' · '+names.length))
 const grid=el('div','gx-icons')
 for(const k of names){
  const cell=el('div','gx-iconcell')
  const pair=el('span','gx-iconpair');pair.innerHTML=icon(k,{size:20,title:ICON_META[k][1]})+icon(k,{size:32})
  cell.append(pair,el('span','gx-iconname',k));grid.append(cell)
 }
 host.append(grid)
}

hydrate(document)
for(const list of document.querySelectorAll('.ak-tabs'))bindTabs(list)
const sheet=$('#confirm-sheet'),scrim=$('#confirm-scrim')
$('#open-confirm').addEventListener('click',()=>openSheet(sheet,{scrim}))
$('#confirm-stay').addEventListener('click',()=>closeSheet(sheet))
$('#confirm-leave').addEventListener('click',()=>closeSheet(sheet))
document.documentElement.dataset.ready='1'
