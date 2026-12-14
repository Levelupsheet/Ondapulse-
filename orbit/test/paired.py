import asyncio,sys,json,time
from playwright.async_api import async_playwright
import os
from pathlib import Path
flags=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']
Path('evidence').mkdir(exist_ok=True)
async def run():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags+['--disable-accelerated-2d-canvas','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
  pages=[]
  async def prepare(i):
   p=await b.new_page(viewport={'width':390 if i else 960,'height':780 if i else 620},has_touch=bool(i),is_mobile=bool(i),reduced_motion='reduce')
   p.on('pageerror',lambda e:print('error',i,str(e)[:120]))
   await p.add_init_script("window.F=[];requestAnimationFrame(function watch(t){F.push(t);requestAnimationFrame(watch)})")
   await p.goto('http://127.0.0.1:'+str(4192+i)+'/?render=2d')
   await p.locator('#startButton').wait_for()
   return p
  pages=await asyncio.gather(*[prepare(i) for i in range(2)])
  async def start(p):
   await p.locator('#startButton').click()
   await p.wait_for_selector('body.verified-flight')
   await p.keyboard.down('Space')
   await p.evaluate('F=[]')
  await asyncio.gather(*[start(p) for p in pages])
  t=time.monotonic()
  async def summary(label):
   data=await (await pages[1].request.get('http://127.0.0.1:4193/report')).json()
   print(label,round(time.monotonic()-t,2),json.dumps(data),flush=True)
   for i,p in enumerate(pages):
    print(i,await p.evaluate('''()=>{let a=F.slice(1).map((t,i)=>t-F[i]).sort((a,b)=>a-b);return [document.body.className,a.length,...[.5,.95,.99].map(q=>a[Math.floor(q*a.length)])]}'''))
  await asyncio.sleep(9)
  await summary('steady')
  await pages[0].evaluate("()=>{let end=performance.now()+2600;while(performance.now()<end){}}")
  await asyncio.sleep(4)
  await summary('after stall')
  for i,p in enumerate(pages):
   await p.screenshot(path='evidence/'+sys.argv[1]+'-client'+str(i)+'.jpg',quality=85)
  await summary('final')
  await b.close()
asyncio.run(run())
