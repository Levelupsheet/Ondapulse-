import {mkdirSync,readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs'
const file=f=>readFileSync(f,'utf8')
const dist='quantum-sheet.html',start='/*Q2_ASSETS*/',end='/*Q2_END*/'
let data
// Reuse embedded compressed resources in a clean checkout. Regenerate via generate.py.
if(existsSync('media/phase2.mp3')){
 data=Object.fromEntries([...Array.from({length:8},(_,i)=>'arc'+i+'.webp'),...Array.from({length:3},(_,i)=>'phase'+i+'.mp3')].map(p=>[p.split('.')[0],readFileSync('media/'+p).toString('base64')]))
}else if(existsSync(dist)&&file(dist).includes(start))data=JSON.parse(file(dist).split(start)[1].split(end)[0])
else throw Error('Generate assets with python generate.py')
if(Object.keys(data).length!==11||Object.values(data).some(d=>d.length<10000))throw Error('Incomplete media')
let body=['sim.mjs','music.js','state.js','detail.js','gateway.js','art.js','ui.js','online.js','touch-guard.js','drive.js'].map(p=>file('src/'+p).replace(/^export /gm,'')).join('\n')
new Function(body)
const vendor=existsSync('three.min.js')?'<script>/*'+file('LICENSE-three')+'*/\n'+file('three.min.js')+'</script>':file(dist).match(/<script>\/\*[\s\S]+?<\/script>(?=<script>\r?\n\(\(\)=>)/)?.[0]
if(!vendor)throw Error('Missing Three.js distribution')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/quantum-sheet.html',file('src/base.html')+vendor+'<script>\n(()=>{\nconst platform=null,media='+start+JSON.stringify(data)+end+';\n'+body+'\n})();</script></html>')
