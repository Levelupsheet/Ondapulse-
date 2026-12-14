from pacing import *
from time import monotonic
with sync_playwright() as pw:
 Path('evidence').mkdir(exist_ok=True)
 backend='webgl';mobile=True;duration=int(os.getenv('QA_SECONDS','600'))
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags)
 w,h=(740,360) if mobile else (1024,600)
 p=b.new_page(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile)
 init(p);p.on('console',lambda e:print(e.type,e.text[:240]) if e.type=='error' or 'tsl' in e.text.lower() else None)
 p.add_init_script("localStorage.setItem('qs1options',JSON.stringify({quality:%d,perf:true,auto:true}))"%(0 if duration>10 else 1))
 p.set_default_timeout(45000)
 start=monotonic()
 p.goto('http://127.0.0.1:8044/orbit/quantum.html?backend='+backend)
 tag='evidence/q'+backend+('touch' if mobile else '')
 def shot(n):
  p.screenshot(path=tag+n+'.jpg',quality=89)
  print(n,round(monotonic()-start,2),p.locator('#perf').text_content(),p.locator('#view canvas').get_attribute('data-backend'))
 p.wait_for_selector('#nav button.main');p.wait_for_timeout(1800);shot('hangar')
 p.evaluate('''()=>{const nav=[...document.querySelectorAll('#nav button')];(nav.find(b=>b.innerText.toLowerCase().includes("practice"))||nav[0]).click()}''')
 p.locator('article button.main').evaluate('(el)=>el.click()')
 p.wait_for_selector('#hud');shot('grid')
 if mobile:
  c=p.context.new_cdp_session(p)
  targets=[p.locator('#'+i).bounding_box() for i in ['gas','boost','joy']]
  c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=a['x']+a['width']*.5,y=a['y']+a['height']/2,id=j) for j,a in enumerate(targets)]))
  print('held',p.locator('#touch .held').count())
 else:p.keyboard.down('w');p.keyboard.down('Space')
 p.wait_for_function("Number(document.querySelector('#speed strong')?.textContent)>120",timeout=80000)
 shot('boost');p.wait_for_timeout(1200);shot('race')
 if mobile:c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
 else:p.keyboard.up('Space')
 p.evaluate('F=[];L=[];D=[]');t=monotonic()
 while monotonic()-t<duration:
  p.wait_for_timeout(min(30,duration)*1000)
  print(round(monotonic()-t),stats(p),p.locator('#perf').text_content(),p.locator('#speed').text_content())
  assert not p.locator('#hud').is_hidden(), 'Practice exited before the time target'
 shot('run');b.close()
