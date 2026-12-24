import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {ICONS,ICON_META,ICON_GRID,icon,iconNames} from '../src/ui-kit/icons.js'

const KIT=fileURLToPath(new URL('../src/ui-kit/',import.meta.url))
const read=name=>readFileSync(join(KIT,name),'utf8')
const tokensCss=read('tokens.css'),kitCss=read('kit.css')
const noComments=s=>s.replace(/\/\*[\s\S]*?\*\//g,'')
// first definition wins: later ones are the reduced-motion and scope overrides
const defined=new Map()
for(const m of noComments(tokensCss).matchAll(/(--ak-[a-z0-9-]+)\s*:\s*([^;}]+)/g))if(!defined.has(m[1]))defined.set(m[1],m[2].trim())

// Walks SVG path data and returns every coordinate it names (end points and control points), absolute.
function pathPoints(d){
 const tokens=d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g)||[]
 assert.equal(tokens.join('').replace(/\s/g,''),d.replace(/[\s,]/g,''),'path data has characters that are not commands or numbers')
 const arity={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0}
 const points=[];let i=0,x=0,y=0,sx=0,sy=0,cmd=''
 const num=()=>{assert.ok(i<tokens.length&&!/^[A-Za-z]$/.test(tokens[i]),'path ends in the middle of a command');return Number(tokens[i++])}
 assert.match(tokens[0]||'',/^[Mm]$/,'path must start with a move')
 while(i<tokens.length){
  if(/^[A-Za-z]$/.test(tokens[i]))cmd=tokens[i++]
  else assert.ok(cmd&&!/z/i.test(cmd),'number without a command')
  const up=cmd.toUpperCase(),rel=cmd!==up
  if(up==='Z'){x=sx;y=sy;continue}
  const a=Array.from({length:arity[up]},num)
  const bx=rel?x:0,by=rel?y:0
  if(up==='H'){x=bx+a[0]}
  else if(up==='V'){y=by+a[0]}
  else if(up==='A'){assert.ok(a[0]>=0&&a[1]>=0,'negative arc radius');assert.ok((a[3]===0||a[3]===1)&&(a[4]===0||a[4]===1),'arc flags must be 0 or 1');x=bx+a[5];y=by+a[6]}
  else{for(let k=0;k<a.length-2;k+=2)points.push([bx+a[k],by+a[k+1]]);x=bx+a[a.length-2];y=by+a[a.length-1]}
  points.push([x,y])
  if(up==='M'){sx=x;sy=y;cmd=rel?'l':'L'}
 }
 return points
}

test('every icon resolves to well-formed paths inside the 24 grid',()=>{
 const names=iconNames()
 assert.ok(names.length>=60,'the family covers the game')
 assert.equal(ICON_GRID,24)
 for(const name of names){
  const body=ICONS[name]
  assert.match(name,/^[a-z][a-z0-9-]*$/,name+': icon names are lower-case with hyphens')
  const paths=[...body.matchAll(/<path d="([^"]+)"\/>/g)]
  assert.ok(paths.length>=1,name+': has a path')
  assert.equal(paths.map(m=>m[0]).join(''),body,name+': markup is path elements only, nothing else')
  for(const [,d] of paths)for(const [x,y] of pathPoints(d)){
   assert.ok(Number.isFinite(x)&&Number.isFinite(y),name+': coordinates are numbers')
   assert.ok(x>=1&&x<=23&&y>=1&&y<=23,name+': point '+x+','+y+' leaves no room for the stroke inside the 24 grid')
  }
  assert.ok(ICON_META[name]&&ICON_META[name][1],name+': has a plain label')
  const svg=icon(name,{size:20,title:ICON_META[name][1]})
  assert.match(svg,/^<svg [^>]*viewBox="0 0 24 24"[^>]*width="20" height="20"[^>]*>.*<\/svg>$/s,name+': icon() returns one svg element')
  assert.ok(!/style=/.test(svg),name+': no inline style')
  assert.ok(svg.includes('role="img"')&&svg.includes('<title>'),name+': a titled icon is announced')
  assert.ok(icon(name).includes('aria-hidden="true"'),name+': an untitled icon is hidden from assistive technology')
 }
 assert.throws(()=>icon('no-such-icon'),/unknown icon/)
})

test('the icon family covers every set the directive names',()=>{
 const need=['blaster','spread','laser','plasma','missiles','shield','magnet','chrono','repair','ammo','bomb',
  'hull','shards','score','stage','clock','warp',
  'strike','rail','dodge','pulse','surge','heal','interact','cargo','pad','objective',
  'boost','aegis','seeker','mine','emp','well',
  'part','trophy','cache','concord','dominion',
  'rarity-common','rarity-uncommon','rarity-rare','rarity-epic','rarity-legendary',
  'pause','settings','sound-on','sound-off','music','vibration','fullscreen','back','close','confirm','info','left-handed',
  'hangar','universe','fly-again','sign-in']
 for(const name of need)assert.ok(ICONS[name],'missing icon: '+name)
 assert.equal(new Set(Object.values(ICONS)).size,Object.keys(ICONS).length,'no two names share a drawing')
})

test('the sprite sheet holds the same drawings as icons.js',()=>{
 const sprite=read('icons.svg')
 const symbols=new Map([...sprite.matchAll(/<symbol id="ak-([a-z0-9-]+)" viewBox="0 0 24 24"[^>]*>(.*?)<\/symbol>/g)].map(m=>[m[1],m[2]]))
 assert.deepEqual([...symbols.keys()].sort(),iconNames().sort())
 for(const [name,body] of symbols)assert.equal(body,ICONS[name],name)
 assert.ok(!/<script|style=|<style/i.test(sprite))
})

test('the gallery has no inline style or script',()=>{
 const html=read('gallery.html')
 assert.ok(!/\sstyle\s*=/i.test(html),'no style attributes')
 assert.ok(!/<style[\s>]/i.test(html),'no style elements')
 assert.ok(!/\son[a-z]+\s*=/i.test(html),'no inline event handlers')
 assert.ok(!/javascript:/i.test(html),'no javascript: URLs')
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
  assert.match(m[1],/\ssrc="\.\/[^"]+"/,'scripts are external and local')
  assert.equal(m[2].trim(),'','no inline script body')
 }
 assert.ok(!/https?:\/\//i.test(html.replace(/xmlns="[^"]+"/g,'')),'no remote resources')
 for(const name of ['kit.css','tokens.css','gallery.css','fonts/fonts.css'])assert.ok(!/@import|https?:\/\//i.test(noComments(read(name))),name+': no remote or imported styles')
 // every icon and radial placeholder in the gallery names a real icon
 for(const m of html.matchAll(/data-(?:icon|radial)="([^"]+)"/g))assert.ok(ICONS[m[1]],'gallery uses unknown icon '+m[1])
 for(const m of html.matchAll(/icons\.svg#ak-([a-z0-9-]+)/g))assert.ok(ICONS[m[1]],'gallery uses unknown symbol '+m[1])
})

test('every --ak- variable used by the kit is defined in tokens.css',()=>{
 // set at run time or by a component for its own children, never a token
 const local=new Set(['--ak-value','--ak-ghost','--ak-meter','--ak-ring','--ak-rarity','--ak-frame-shape'])
 for(const [file,css] of [['kit.css',kitCss],['tokens.css',tokensCss],['gallery.css',read('gallery.css')]]){
  for(const m of noComments(css).matchAll(/var\(\s*(--[a-z0-9-]+)/g)){
   assert.match(m[1],/^--ak-/,file+': only kit variables are read ('+m[1]+')')
   assert.ok(defined.has(m[1])||local.has(m[1]),file+' uses '+m[1]+', which tokens.css does not define')
  }
 }
 for(const name of local)if(name!=='--ak-value'&&name!=='--ak-ghost')assert.ok(new RegExp(name+'\\s*:').test(kitCss),name+' is assigned in kit.css')
 for(const m of noComments(kitCss).matchAll(/(^|[},])\s*([^{}@]+)\{/g)){
  for(const sel of m[2].split(',')){
   const s=sel.trim()
   if(!s||/^(from|to|\d+%)$/.test(s))continue
   assert.match(s,/^(?:[a-z]+)?(?:\.ak-|\[class[\^*]="| ?ak-|:root:not\(\.ak-allow-motion\) \.ak-)/,'kit.css selector is not scoped to an ak- class: '+s)
  }
 }
})

test('no text in the kit is set under 11 px, and in-play sizes start at 12',()=>{
 const px=v=>{const m=String(v).match(/^(\d+(?:\.\d+)?)px$/);return m?Number(m[1]):null}
 assert.equal(px(defined.get('--ak-text-label')),11)
 assert.equal(px(defined.get('--ak-text-xs')),12)
 for(const [name,value] of defined){
  if(!name.startsWith('--ak-text-'))continue
  const size=px(value)??px((value.match(/clamp\(\s*([^,]+),/)||[])[1])
  assert.ok(size!==null&&size>=11,name+' resolves to at least 11 px ('+value+')')
 }
 let seen=0
 for(const m of noComments(kitCss).matchAll(/(?:^|[;{\s])font(-size)?\s*:\s*([^;}]+)/g)){
  const value=m[2].trim()
  if(!m[1]&&/^(inherit|initial|unset)$/.test(value))continue
  seen++
  const viaToken=value.match(/var\((--ak-text-[a-z0-9-]+)\)/)
  if(viaToken){assert.ok(defined.has(viaToken[1]),viaToken[1]);continue}
  const sizes=[...value.matchAll(/(\d+(?:\.\d+)?)px/g)].map(s=>Number(s[1]))
  assert.ok(sizes.length>0,'font size must be a text token or pixels: '+value)
  for(const s of sizes)assert.ok(s>=11,'font size under 11 px in kit.css: '+value)
  assert.ok(!/\d(em|rem|%|vw|vh)\b/.test(value),'font size uses a relative unit that could fall under 11 px: '+value)
 }
 assert.ok(seen>20,'the scan found the font declarations')
})

test('motion, safe areas and handedness are tokens',()=>{
 assert.equal(defined.get('--ak-dur-feedback'),'120ms')
 assert.equal(defined.get('--ak-dur-panel'),'240ms')
 const screen=parseInt(defined.get('--ak-dur-screen'),10),long=parseInt(defined.get('--ak-dur-screen-long'),10)
 assert.ok(screen>=400&&screen<=600&&long>=400&&long<=600,'screen changes take 400 to 600 ms')
 for(const side of ['top','right','bottom','left'])assert.equal(defined.get('--ak-safe-'+side),'env(safe-area-inset-'+side+',0px)')
 assert.equal(defined.get('--ak-touch'),'44px')
 assert.match(tokensCss,/@media \(prefers-reduced-motion:reduce\)\{[\s\S]*--ak-travel-md:0px/)
 assert.match(tokensCss,/\.ak-left-handed\{--ak-hand:-1\}/)
 assert.match(kitCss,/\.ak-left-handed \.ak-dock\{flex-direction:row-reverse\}/)
 // moving parts animate transform and opacity (plus colour on feedback), never layout
 for(const m of noComments(kitCss).matchAll(/transition\s*:\s*([^;}]+)/g)){
  for(const part of m[1].split(/,(?![^(]*\))/)){
   const prop=part.trim().split(/\s+/)[0]
   assert.ok(['transform','opacity','visibility','background-color','border-color','color'].includes(prop),'transition on a layout property: '+prop)
  }
 }
 for(const m of noComments(kitCss).matchAll(/@keyframes [a-z-]+\{([\s\S]*?\})\}/g)){
  for(const d of m[1].matchAll(/([a-z-]+)\s*:/g))assert.ok(['opacity','transform'].includes(d[1]),'keyframes animate '+d[1])
 }
})

const sha=(file,text)=>{let b=readFileSync(file);if(text)b=Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n'));return createHash('sha256').update(b).digest('hex')}

test('FONTS.md lists a matching sha256 for every file in fonts/',()=>{
 const doc=read('FONTS.md'),dir=join(KIT,'fonts'),files=readdirSync(dir).sort()
 assert.ok(files.filter(f=>f.endsWith('.woff2')).length>=2,'a display face and a UI face')
 for(const f of files){
  const row=doc.match(new RegExp('\\| `'+f.replace(/[.[\]]/g,'\\$&')+'` \\|[^|]*\\| `([0-9a-f]{64})` \\|'))
  assert.ok(row,'FONTS.md has no sha256 row for fonts/'+f)
  assert.equal(sha(join(dir,f),/\.(txt|css)$/.test(f)),row[1],'sha256 of fonts/'+f)
 }
 for(const f of files.filter(f=>f.endsWith('.woff2'))){
  const b=readFileSync(join(dir,f))
  assert.equal(b.subarray(0,4).toString('latin1'),'wOF2',f+' is a WOFF2 file')
  assert.ok(read('fonts/fonts.css').includes("url('./"+f+"')"),f+' is declared in fonts.css')
 }
 assert.ok(files.some(f=>/^OFL-.*Oxanium/.test(f))&&files.some(f=>/^OFL-.*Inter/.test(f)),'each face keeps its licence text beside it')
 for(const f of files.filter(f=>f.startsWith('OFL-')))assert.match(readFileSync(join(dir,f),'utf8'),/SIL Open Font License, Version 1\.1/)
 const faces=read('fonts/fonts.css')
 assert.equal((faces.match(/@font-face/g)||[]).length,(faces.match(/font-display:swap/g)||[]).length)
 assert.ok(!/url\(\s*['"]?(?:https?:|\/)/.test(faces),'font URLs are relative')
})

const sibling=fileURLToPath(new URL('../../../SheeT/src/ui-kit/',import.meta.url))
test('the SheeT copy of the kit is byte-identical',{skip:existsSync(sibling)?false:'no SheeT checkout beside this one'},()=>{
 const list=(dir,base='')=>readdirSync(join(dir,base)).flatMap(n=>statSync(join(dir,base,n)).isDirectory()?list(dir,base+n+'/'):[base+n])
 const shared=f=>!/^gallery\./.test(f)
 const here=list(KIT).filter(shared).sort(),there=list(sibling).sort()
 assert.deepEqual(there,here,'the same files in both copies (the gallery stays in this copy only)')
 for(const f of here)assert.ok(readFileSync(join(KIT,f)).equals(readFileSync(join(sibling,f))),f+' differs between the two copies')
})
