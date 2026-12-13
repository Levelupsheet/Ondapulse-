import {readFileSync as read,writeFileSync as write} from 'node:fs'
let html='../ecosystem/template.html',css='../ecosystem/universe.css'
let template=read(html,'utf8'),style=read(css,'utf8')
if(!template.includes('<!--products--></div>'))throw Error('Review portal insertion point')
if(!style.includes('.quantum-launch{'))write(css,style+'\n'+read('portal.css'))
if(!template.includes('class="quantum-launch"'))write(html,template.replace('<!--products--></div>',s=>s+'\n'+read('portal.html')))
