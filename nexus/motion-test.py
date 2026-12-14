"""Exercise hero selection, actual casts and field rendering in a temporary client."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import tempfile,os
hook = """
window.motion=(pick,ability)=>{
  game=create([pick,(pick+1)%8,(pick+2)%8,(pick+3)%8],1,true)
  roster=game.units.slice(0,4).map(u=>heroes[u.pick].name)
  game.time=7
  game.tick=140
  game.units.slice(0,4).forEach((u,i)=>{
    u.x=[-2,-6,1,6][i]
    u.z=[0,2,.5,-2][i]
    u.face=i<2?1.57:-1.57
  })
  const p=player()
  for(let i=0;i<6;i++)choose(game,p,i===2&&ability===4?1:0)
  p.hp-=200
  if(!cast(game,p,Math.min(3,ability),game.units[2])) throw Error('cast failed')
  if(ability===0)launch()
  game.time+=.17
  render(7.17)
  for(let i=0;i<15;i++)tick(game,[{},{},{},{}])
  render(7.75)
  instruments()
  for(const o of actors.values()){
    if(!o.suitSkeleton)continue
    if(!o.suitSkeleton.boneMatrices.every(Number.isFinite))throw Error('invalid transform')
  }
  return renderer.getContext().getError()
}
window.checkBounds=()=>{
  for(let x of [-54,54])for(let z of [-28,28]){
    const aim=boundedAim({x,z},x*10,z*8)
    if(Math.abs(aim.x)>58||Math.abs(aim.z)>30)throw Error('out of bounds aim')
  }
}
window.checkDraw=()=>{online=true; game.draw=true;finish()}
"""
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    page=Path(tmp)/'motion.html'
    page.write_text(Path('sheety-nexus.html').read_text().replace('window.onresize = resize',hook+'window.onresize = resize').replace('requestAnimationFrame(animate)','void 0'))
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':800,'height':450})
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:120]) if m.type=='error' else None)
    p.add_init_script("localStorage.setItem('nexus1cfg',JSON.stringify({quality:1}))")
    p.goto(page.as_uri())
    p.locator('.primary').click()
    p.evaluate('checkBounds()')
    for pick in range(8):
        for a in range(5):
            assert p.evaluate(f'motion({pick},{a})')==0
            assert not errors,errors
        print('Rendered all five abilities for hero',pick,flush=True)
    p.evaluate('checkDraw()')
    p.get_by_text('Draw',exact=True).wait_for()
    assert '0 XP' in p.locator('.modal').inner_text()
    assert not errors,errors
    print('All 40 casts, finite bone transforms, valid WebGL, aim bounds and draw UI passed.')
    b.close()
