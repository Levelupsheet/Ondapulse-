import sys,os

from pacing import *
dest=Path(sys.argv[1]);dest.mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags+['--disable-accelerated-2d-canvas'] if os.getenv('QA_SOFTWARE')=='1' else [])
 print(dest,b.version,'software' if os.getenv('QA_SOFTWARE')=='1' else 'default adapter')
 for m,render in [(False,'auto'),(False,'2d'),(True,'auto'),(True,'2d'),(False,'auto&spread')]:
  if os.getenv('QA_TOUCH_ONLY')=='1' and not m:continue
  if os.getenv('QA_AUTO_ONLY')=='1' and render=='2d':continue
  if os.getenv('QA_DESKTOP')=='1' and m:continue
  name=('touch' if m else 'desk')+render
  p=b.new_page(viewport={'width':390 if m else 1366,'height':800 if m else 768},has_touch=m,is_mobile=m)
  init(p); p.add_init_script("localStorage.setItem('abyss.settings.v1',JSON.stringify({quality:'auto'}))")
  p.goto('http://127.0.0.1:4173/?render='+render)
  p.locator('#spin-button').click();p.locator('#startButton').click();p.wait_for_selector('body.playing')
  p.locator('#abyss-intro').wait_for(state='hidden');p.keyboard.down('Space')
  p.wait_for_timeout(2300);p.screenshot(path=dest/(name+'-start.jpg'));p.evaluate("F=[];D=[];L=[]")
  p.wait_for_timeout(int(os.getenv('QA_TRACE_MS','11000')))
  observed=stats(p)
  assert observed['state'][-1]=='active'
  print(name,observed,p.evaluate('''()=>[document.body.className,Array.from(document.querySelectorAll("canvas")).map(c=>[c.id,c.width,c.height,c.offsetWidth])]'''),flush=True)
  p.screenshot(path=dest/(name+'.jpg'));p.close()
 b.close()
