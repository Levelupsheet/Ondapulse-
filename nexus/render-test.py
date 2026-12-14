"""Compare fixed scenes at a constant render resolution. Instrument a temporary file only."""
import os, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

hook = """
window.frameCheck = (section)=>{
  game = create([0,3,4,7],1,true)
  roster = game.units.slice(0,4).map(u=>heroes[u.pick].name)
  game.time = 7
  game.tick = 140
  if(section){
    game.units.slice(0,4).forEach((u,i)=>{
      u.x = [-2,-6,1,6][i]
      u.z = [0,2,.5,-2][i]
      u.face = i<2?1.57:-1.57
    })
    cast(game,game.units[0],2,{x:1,z:0})
    cast(game,game.units[3],0,{x:-2,z:0})
    game.time+=.22
  }
  battlefield()
  focusPoint.set(game.units[0].x,0,game.units[0].z)
  render(7)
  skills()
  instruments()
  $("notice").textContent=""
  const {calls, triangles} = renderer.info.render
  return {calls,triangles}
}
"""
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/usr/bin/chromium'),
                        args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for index, path in enumerate(sys.argv[1:] or ['sheety-nexus.html']):
        client=Path(path).read_text()
        page=Path(tmp)/f'comparison{index}.html'
        page.write_text(client.replace('window.onresize = resize',hook+'window.onresize = resize')
                        .replace('requestAnimationFrame(animate)','void 0'))
        p=b.new_page(viewport={'width':1280,'height':720})
        errors=[]
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:140]) if m.type=='error' else None)
        p.add_init_script("localStorage.setItem('nexus1cfg',JSON.stringify({quality:"+os.getenv('TIER','1')+"}))")
        p.goto(page.as_uri(), timeout=120000)
        if 'id="hd-inline"' in client:
            p.locator('.hdShortcut').filter(has_text='✓').wait_for(timeout=120000)
        p.locator('.primary').click()
        for scene in (0,1):
            stats=p.evaluate('section=>frameCheck(section)',scene)
            assert stats['calls']>0 and stats['triangles']>0 and not errors,errors
            print(path,('spawn','reactor')[scene],stats,flush=True)
            p.screenshot(path=f'/tmp/check-{index}-{scene}.jpg',quality=95)
        p.close()
    b.close()
