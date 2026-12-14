const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const html=fs.readFileSync('dist/quantum-sheet.html','utf8'),vendor={exports:{}}
vm.runInNewContext(html.split('<script>')[2].split('</script>')[0],{module:vendor,exports:vendor.exports,console})
const THREE=vendor.exports,noop=()=>{},ctx=new Proxy({},{get:(_,k)=>k.startsWith('create')?()=>({addColorStop:noop}):noop})
let elements={},storage=new Map()
const element=id=>({id,style:{},firstChild:{style:{}},getContext:()=>ctx,append:noop,querySelector:noop,addEventListener:noop,getBoundingClientRect:()=>({left:0}),setPointerCapture:noop,hasPointerCapture:()=>true})
const document={getElementById:id=>elements[id]??=element(id),createElement:element,querySelectorAll:()=>['left','right','gas','boost','reset','brake','joy'].map(id=>document.getElementById(id))}
let mockPad={axes:[0],buttons:Array.from({length:17},()=>({value:0}))}
THREE.WebGLRenderer=class{domElement=element();setSize(){}setPixelRatio(){}info={render:{}};render(){}}
let env={console,document,window:element(),location:{protocol:'file:'},performance,innerWidth:844,innerHeight:390,devicePixelRatio:2,matchMedia:()=>({matches:true}),navigator:{getGamepads:()=>[mockPad]},mockPad,requestAnimationFrame:noop,setTimeout:noop,clearTimeout:noop,assert,THREE,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}}
let code=html.split('<script>').at(-1).split('</script>')[0]
vm.runInNewContext(code.slice(0,code.lastIndexOf('})();'))+`
 for(let i=1;i<=3;i++)for(let c of Object.keys(colors)){
  choose([i,c]);assert.equal(show.jets.length,2);let faces=0;show.traverse(m=>{if(m.isMesh)faces+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3});assert(faces>1500);assert.equal(show.flaps.length,2)
 }
 setup('Time Trial');start()
 const check=a=>assert.equal(input().join(','),a)
 window.onkeydown({code:'KeyW',preventDefault(){}})
 window.onkeydown({code:'Space',preventDefault(){}})
 check('0,1,0,1,0,0')
 window.onkeyup({code:'KeyW'});window.onkeyup({code:'Space'})
 mockPad.axes[0]=.06;mockPad.buttons[7].value=.75
 check('0,0.75,0,0,0,0')
 mockPad.axes[0]=-.67;mockPad.buttons[0].value=1;mockPad.buttons[4].value=1
 check('-0.67,0.75,0,1,-1,0')
 mockPad.axes[0]=0;mockPad.buttons.forEach(b=>b.value=0)
 $('joy').onpointerdown({pointerId:1,clientX:99});$('gas').onpointerdown({pointerId:2});$('boost').onpointerdown({pointerId:3})
 check('1,1,0,1,0,0')
 $('gas').onlostpointercapture({pointerId:2})
 check('1,1,0,1,0,0')
 $('joy').onpointercancel({pointerId:1});$('boost').onpointerup({pointerId:3})
 check('0,0,0,0,0,0')
 tiltActive=true;bank({beta:5,gamma:0})
 for(let i=0;i<20;i++)bank({beta:5,gamma:25})
 assert(input()[0]>.3&&input()[0]<=.38)
 window.orientation=90;clearTilt();bank({beta:0,gamma:0})
 for(let i=0;i<20;i++)bank({beta:-28,gamma:0})
 assert(input()[0]<-.3&&input()[0]>=-.38)
 tiltActive=false;clearTilt()
 check('0,0,0,0,0,0')
 window.onblur();assert(paused);pause();assert(!paused)
 count=0;laps=1;start();count=0;cfg.auto=true
 for(let i=0;i<2200&&!game.finished;i++)loop(last+1000/30)
 assert(game.finished);assert(read('ghost'+key(),[]).length>120)
 start();assert(playback.length>120);assert(ghost)
 console.log('All 15 model combinations, keyboard state, analog dead zone, touch release, pause, 30 Hz synthetic frame times and ghost replay setup passed.')
})();`,env)
