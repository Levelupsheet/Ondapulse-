import {destination,routeInfo} from './src/destination.js'
import {defineConfig} from 'vite'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
const read=path=>readFileSync(resolve('../quantum',path),'utf8')
const data=JSON.parse(read('quantum-sheet.html').split('/*Q2_ASSETS*/')[1].split('/*Q2_END*/')[0])
const paths={},assets=[]
for(const [id,bytes] of Object.entries(data)){
 const source=Buffer.from(bytes,'base64'),suffix=id.startsWith('arc')?'webp':'mp3'
 const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
 const fileName='assets/'+id+'-'+hash+'.'+suffix
 paths[id]='/orbit/'+fileName;assets.push({fileName,source,type:'asset'})
}
export default defineConfig({
 // The guest packager copies hashed workers but only the Three.js notice
 // at the root. Keep the decoder terms with the code in either distribution.
 worker:{rollupOptions:{output:{banner:'/*! '+readFileSync('node_modules/meshoptimizer/LICENSE.md','utf8')+' */'}}},
 base:'/orbit/',build:{target:'es2022',assetsInlineLimit:0,rollupOptions:{output:{// The standalone race deployment excludes planet-* assets. Keep shared
  // modules in a neutral chunk, including the common cloud texture URLs.
  chunkFileNames:chunk=>chunk.name.startsWith('planet-')?'assets/orbit-common-[hash].js':'assets/[name]-[hash].js',
  manualChunks:{renderer:[resolve('src/renderer.ts')]}},input:{quantum:resolve('quantum.html'),planet:resolve('planet.html')}}},
 plugins:[{
  name:'sheety-circuit',
  buildStart(){this.emitFile({type:'asset',fileName:'THREE-LICENSE.txt',source:readFileSync('node_modules/three/LICENSE')});
   this.emitFile({type:'asset',fileName:'MESHOPTIMIZER-LICENSE.txt',source:readFileSync('node_modules/meshoptimizer/LICENSE.md')})
   for(const item of assets)this.emitFile(item)},
  resolveId(id){if(id==='virtual:quantum')return '\0'+id},
  load(id){
   if(id!=='\0virtual:quantum')return
   const source=['sim.mjs','music.js','state.js','detail.js','gateway.js','art.js','ui.js','online.js','touch-guard.js','drive.js'].map(name=>read('src/'+name).replace(/^export /gm,'')).join('\n')
   return 'export function mount(THREE,platform){const media='+JSON.stringify(paths)+';\n'+source+'\n}'
  },
  transformIndexHtml:{order:'pre',handler(html,ctx){
   if(ctx.filename.endsWith('planet.html')){
    const publicRoute=encodeURIComponent(JSON.stringify(routeInfo()))
    return html.replaceAll('__WORLD__',destination.title)
      .replace('__SITE__',destination.site.toUpperCase()+'  /  '+destination.sector)
      .replace('</head>','<meta name="abyss-world" content="'+publicRoute+'"></head>')
   }
   // The game's embedded race is the stage's wormhole: it does not carry the standalone game's title.
   if(ctx.filename.endsWith('quantum.html'))return read('src/base.html').split('<script>')[0].replace('<title>Quantum SheeT • SheeTy Universe</title>','<title>Wormhole race • SheeTy Abyss</title>').replace('<h2>Quantum SheeT</h2>Preparing hangar…','<h2>Wormhole</h2>')+'<script type="module" src="/src/racing.ts"></script></html>'
  }},
  configureServer(server){server.middlewares.use((req,res,next)=>{
   const file=assets.find(a=>'/orbit/'+a.fileName===req.url)
   if(!file)return next()
   res.setHeader('Content-Type',file.fileName.endsWith('mp3')?'audio/mpeg':'image/webp');res.end(file.source)
  })}
 }]
})
