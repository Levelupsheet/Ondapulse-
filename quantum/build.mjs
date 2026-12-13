import {readFileSync as read,writeFileSync} from 'node:fs'
const file=f=>read(f,'utf8')
let body=['sim.mjs','state.js','art.js','ui.js','online.js','drive.js'].map(p=>file('src/'+p).replace(/^export /gm,'')).join('\n')
writeFileSync('quantum-sheet.html',file('src/base.html')+'<script>/*'+file('LICENSE-three')+'*/\n'+file('three.min.js')+'</script><script>\n(()=>{\n'+body+'\n})();</script></html>')
