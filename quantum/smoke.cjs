const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const THREE=require('./three.min.js'),noop=()=>{},ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop})
let elements={}
const node=()=>({style:{},getContext:()=>ctx,append:noop,querySelector:noop,addEventListener:noop})
const document={getElementById:id=>elements[id]??=node(),createElement:node,querySelectorAll:()=>[]}
THREE.WebGLRenderer=class{
 domElement=node();setSize(){}setPixelRatio(){}info={render:{}}
 render(s,c){s.updateMatrixWorld();c.updateMatrixWorld();s.traverse(o=>{if(o.geometry){o.geometry.computeBoundingSphere();assert(Number.isFinite(o.geometry.boundingSphere.radius))}})}
}
let env={console,document,window:node(),location:{protocol:'file:'},performance,innerWidth:1280,innerHeight:720,devicePixelRatio:1,matchMedia:()=>({matches:false}),navigator:{},requestAnimationFrame:noop,setTimeout:noop,assert,THREE}
let code=fs.readFileSync('quantum-sheet.html','utf8').split('<script>').at(-1).split('</script>')[0]
vm.runInNewContext(code.slice(0,code.lastIndexOf('})();'))+`
 render(0);garage();settings();guide();records()
 for(let i=0;i<8;i++){
 track=i;choose([i%3+1,'blue']);setup('Quick Race');start();count=0;loop(last+20)
 let prev=frame(0),worst=1
 for(let j=1;j<=2000;j++){
 let f=frame(game.c.length*j/2000);worst=Math.min(worst,f.up.dot(prev.up));prev=f
 }
 console.log(tracks[i],worst.toFixed(4))
 assert(worst>.92)
 for(let v=0;v<5;v++){cam=v;game.cars[0].s=game.c.length*v/5;render(1)}
 results();home()
 }
 for(let m of modes.filter(x=>x!=='Online Race')){
 setup(m);start();if(m==='Grand Prix')cup={round:1,scores:Array(6).fill(0)}
 while(game.t<240&&!game.cars[0].done)tick(game)
 if(m!=='Practice'){assert(game.cars[0].done);results();assert(db[key()]);if(cup)assert(cup.scores.reduce((a,b)=>a+b)===28)}
 else assert(!game.cars[0].done)
 home()
 }
})();`,env)
