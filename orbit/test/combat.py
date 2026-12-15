from pacing import *
with sync_playwright() as pw:
 desktop=os.getenv('QA_DESKTOP')=='1'
 software=os.getenv('QA_SOFTWARE','0' if desktop else '1')=='1'
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags+['--disable-accelerated-2d-canvas'] if software else [])
 p=b.new_page(viewport={'width':1366,'height':768} if desktop else {'width':390,'height':752},
              is_mobile=not desktop,has_touch=not desktop,reduced_motion='reduce')
 init(p)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('http://127.0.0.1:4173/?render='+('auto' if desktop else '2d'))
 p.locator('#spin-button').click()
 p.locator('#startButton').click()
 p.wait_for_selector('body.playing')
 print(b.version,'desktop' if desktop else 'touch','software' if software else 'default')
 p.evaluate("""()=>{
    window.renderSamples={webgl:0,canvas:0}
    const sample=()=>{
      if(document.body.classList.contains('playing')){
        renderSamples[document.body.classList.contains('stage-3d')?'webgl':'canvas']++
      }
      setTimeout(sample,1000)
    }
    sample()
 }""")
 p.evaluate('F=[];L=[];D=[]')
 t=time.monotonic();last=0;seen=set()
 Path('evidence').mkdir(exist_ok=True)
 while time.monotonic()-t<int(os.getenv('QA_SECONDS','1202')):
  p.wait_for_timeout(1500)
  status,stage,k,phase=p.evaluate("()=>[sim.status,sim.stage,sim.boss?.kind,sim.boss?Math.ceil(3*sim.boss.hp/sim.boss.maxHP):0]")
  if k and (k,phase) not in seen:
   seen.add((k,phase));print('boss',k,phase,flush=True);p.screenshot(path='evidence/abyss-'+k+str(phase)+'.jpg',quality=90)
  if status!='active' and p.locator('[data-action=again]').is_visible():
   print('restart',status,stage);p.locator('[data-action=again]').click()
  elif status=='death' and p.locator('[data-action=hangar]').is_visible():
   print('replace',stage);p.locator('[data-action=hangar]').click()
   p.locator('#spin-button').click();p.locator('#startButton').click()
   p.wait_for_selector('body.playing')
  if time.monotonic()-t-last>60:
   last=time.monotonic()-t;print(int(last),stats(p),p.evaluate('renderSamples'),flush=True)
 result=stats(p)
 modes=p.evaluate('renderSamples')
 print('finished',result,seen,modes,errors,flush=True)
 assert not errors and result['frames'] and result['metrics']['bossTicks']>0
 if desktop:assert modes['webgl']>0 and result['draw']>0
 b.close()
