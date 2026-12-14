"""Exercise the unmodified distribution through desktop and touch paths."""
import os,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
url=sys.argv[1] if len(sys.argv)>1 else Path('dist/quantum-sheet.html').resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 print('Chromium',b.version,flush=True)
 for mobile in (False,True):
  p=b.new_page(viewport=dict(width=844 if mobile else 1100,height=390 if mobile else 640),is_mobile=mobile,has_touch=mobile)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda e:errors.append(e.text[:200]) if e.type=='error' else None)
  p.add_init_script("""localStorage.setItem('qs1options',JSON.stringify({quality:1,perf:true}));window.framesQA=[];requestAnimationFrame(function sample(t){framesQA.push(t);requestAnimationFrame(sample)})""")
  t=time.monotonic();p.goto(url)
  p.locator('#nav button.main').wait_for()
  print('touch',mobile,'menu ms',round((time.monotonic()-t)*1000),'init',errors[:2],flush=True)
  def button(name):
   el=p.locator('#menu button').filter(has_text=name)
   if mobile:el.tap()
   else:el.click()
  p.locator('#nav button.main').click()
  p.locator('article button.main').click()
  p.locator('#hud').wait_for()
  if mobile:
   c=p.context.new_cdp_session(p)
   targets=[p.locator('#'+i).bounding_box() for i in ['gas','boost','joy']]
   c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=a['x']+a['width']/2,y=a['y']+a['height']/2,id=j) for j,a in enumerate(targets)]))
  else:
   p.keyboard.down('w');p.keyboard.down('Space')
  for i in range(70):
   if int(p.locator('#speed strong').text_content())>100:break
   p.wait_for_timeout(350)
  assert int(p.locator('#speed strong').text_content())>100,errors
  p.evaluate('framesQA.length=0')
  p.wait_for_timeout(5200)
  print('sample',p.locator('#perf').text_content(),p.evaluate("""()=>{const a=framesQA.slice(1).map((v,i)=>v-framesQA[i]).sort((a,b)=>a-b);return {frames:a.length,fps:1000*a.length/(framesQA.at(-1)-framesQA[0]),p95:a[Math.floor(a.length*.95)],heap:performance.memory?.usedJSHeapSize}}"""),flush=True)
  p.screenshot(path='/tmp/actual'+str(mobile)+'.jpg',quality=90)
  if mobile:
   c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
   p.locator('#pause').tap()
  else:
   p.keyboard.up('w');p.keyboard.up('Space');p.keyboard.press('Escape')
  button('Resume')
  if not mobile:
   p.evaluate("""()=>{window.extQA=document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context');extQA.loseContext()}""")
   p.locator('#menu').wait_for();p.wait_for_timeout(400);p.evaluate('extQA.restoreContext()')
   p.wait_for_timeout(2000);button('Resume')
   p.wait_for_timeout(900)
   assert not p.evaluate("document.querySelector('#view canvas').getContext('webgl2').isContextLost()")
  p.locator('#pause').click();button('Exit race')
  p.locator('#nav').wait_for()
  print('issues',errors[:3],flush=True);assert not errors
  p.close()
 b.close()
