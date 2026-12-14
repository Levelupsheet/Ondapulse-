from pacing import *
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags+['--disable-accelerated-2d-canvas'])
 p=b.new_page(viewport={'width':390,'height':752},is_mobile=True,has_touch=True,reduced_motion='reduce');init(p)
 p.goto('http://127.0.0.1:4173/?render=2d');p.locator('#spin-button').click();p.locator('#startButton').click();p.wait_for_selector('body.playing')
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
   last=time.monotonic()-t;print(int(last),stats(p),flush=True)
 print('finished',stats(p),seen);b.close()
