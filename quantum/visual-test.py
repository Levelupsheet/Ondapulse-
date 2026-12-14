"""Render real game states. Only local QA copy exposes camera and simulation hooks."""
from pathlib import Path
import os,sys,time,json
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]);out.mkdir(exist_ok=True)
doc=Path('dist/quantum-sheet.html').read_text()
qa=out/'inspect.html'
qa.write_text(doc.replace('new T.WebGLRenderer({','new T.WebGLRenderer({preserveDrawingBuffer:true,').replace('resize();home();refresh();requestAnimationFrame(loop)', '''window.inspectRace={start:i=>{track=i;laps=1;start()},run:(n,control)=>{count=0;for(let i=0;i<n;i++)tick(game,control?[control]:[]);instruments();render(game.t)},apex:()=>{count=0;while(game.cars[0].s<game.c.points[1024].s&&game.t<100)tick(game);instruments();render(game.t)},game:()=>game,choose,home,garage,results,render,setup,config:cfg,player:()=>game.cars[0],scene,renderer};resize();home();refresh()'''))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1120,'height':660})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text[:500]) if e.type=='error' else None)
 p.add_init_script("localStorage.setItem('qs1options',JSON.stringify({quality:2,perf:false}))")
 start=time.time();p.goto(qa.resolve().as_uri());p.wait_for_selector('button.main')
 ev=p.evaluate
 def shot(name):
  p.wait_for_timeout(250);ev('inspectRace.render(inspectRace.game()?.t||1.3)')
  p.screenshot(path=out/(name+'.jpg'),quality=90)
  print(name,round(time.time()-start,2),errors[:2],flush=True)
 if 'land' in sys.argv:
  for i in [3,5]:
   ev('window.q=inspectRace;q.start(%d);q.run(330)'%i)
   shot('race'+str(i))
  b.close();qa.unlink();assert not errors;sys.exit()
 if 'apex' in sys.argv:
  ev('window.q=inspectRace;q.start(7);q.apex()')
  shot('apex')
  b.close();qa.unlink();assert not errors;sys.exit()
 shot('home')
 ev("window.q=inspectRace;q.garage()")
 shot('hangar')
 for i in [2,3,1]:
  ev("q.choose([%d,'blue']);q.garage()"%i)
  shot('hull'+str(i))
 ev("q.setup('Quick Race')")
 shot('setup')
 for i in [0,2,1,6,3,4,5,7]:
  ev('q.start(%d)'%i)
  if i==0:
   shot('grid');p.keyboard.down('w');p.keyboard.down('Space')
   ev('q.run(135,[0,1,0,1,0,0])')
   shot('boost');p.keyboard.up('Space');p.keyboard.up('w')
   if 'clip' in sys.argv:
    for k in range(48):
     ev('q.run(4,[0,1,0,1,0,0])')
     p.screenshot(path=out/('motion%03d.jpg'%k),quality=90)
  ev('q.run(%d)'%([340,217,526,330,440,330,524,1580][i]))
  shot('race'+str(i))
  if i==2 and 'slice' in sys.argv:break
 ev("q.start(0);q.run(160,[1,1,0,0,0,0]);q.player().immune=0;q.player().x=q.game().c.w;q.run(1,[1,1,0,0,0,0])")
 shot('impact')
 ev("q.run(4200);q.results()")
 shot('results')
 p.set_viewport_size(dict(width=844,height=390));ev("window.onresize();q.start(0);q.run(300)");shot('mobile')
 p.set_viewport_size(dict(width=390,height=844));ev("window.onresize();q.home()");shot('portrait')
 print(ev('q.renderer.info.memory'),errors[:4]);b.close();qa.unlink()
 assert not errors
