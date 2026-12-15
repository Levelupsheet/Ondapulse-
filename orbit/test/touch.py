"""Hold three action buttons while steering through Kestrel IX via Chromium touch.
Use a loopback --mode test build. The test reads the encounter to steer and
never writes the simulation or clocks. Device emulation is supplemental.
"""
from pacing import flags, sync_playwright, os, Path
import math
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags)
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
 errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)))
 p.set_default_timeout(90000)
 p.goto('http://127.0.0.1:8044/orbit/planet.html?backend=webgl&hull=3&paint=purple')
 p.locator('#main').tap()
 p.locator('#ui').wait_for()
 print('browser',b.version,p.locator('canvas').get_attribute('data-backend'))
 session=p.context.new_cdp_session(p)
 output=Path(os.getenv('TOUCH_OUT','/tmp/kestrel-touch'))
 output.mkdir(exist_ok=True,parents=True)
 pos=[p.locator(a).bounding_box() for a in ['#stick','[data-button="1"]','[data-button="4"]','[data-button="8"]']]
 points=[dict(x=a['x']+a['width']/2,y=a['y']+a['height']/2,id=j+1) for j,a in enumerate(pos)]
 stick=points[0].copy()
 session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=points))
 held=p.locator('#actions .held').count()
 print('held attacks',held)
 assert held==3
 seen=set()
 for j in range(600):
  p.wait_for_timeout(95)
  mode,g=p.evaluate('()=>[__k9.mode,__k9.state]')
  if mode!='play':break
  player=g['player'];ret=g['phase']=='return'
  dest=(g.get('shard') or g['pad']) if ret else (g['enemies'] or [player])[0]
  dx=dest['x']-player['x'];dz=dest['z']-player['z'];r=math.hypot(dx,dz)
  m=44/r if r>(1 if ret else 3) else 0
  points[0].update(x=stick['x']+dx*m,y=stick['y']+dz*m)
  session.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=points))
  seq='return' if ret else 'boss'+str(dest.get('phase')) if dest.get('type')=='keeper' else 'group'+str(g['wave'])
  if (seq not in seen and (ret or r<6.2)):
   seen.add(seq)
   p.screenshot(path=output/('touch-'+seq+'.jpg'),quality=92)
   print(seq,g['tick'],player['hp'],p.locator('#hint').is_visible())
 session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
 print('end',g['phase'],mode,g['tick'],player['hp'])
 assert g['phase']=='extracted' and 'boss2' in seen and 'return' in seen
 p.wait_for_function("__k9.mode==='result'")
 assert p.locator('#actions .held').count()==0
 assert not errors,errors[:3]
 b.close()
