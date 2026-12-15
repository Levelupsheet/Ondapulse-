"""Two isolated browser contexts against pilot-host.mjs. Use QA_DEATH=1 on both processes for spectate."""
from playwright.sync_api import sync_playwright
import os,time,json
from pathlib import Path
from pacing import init,stats,flags
dest=Path(os.getenv('QA_OUT','/tmp/paired-v3'))
dest.mkdir(exist_ok=True,parents=True)
origin='http://127.0.0.1:4187'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=(flags if os.getenv('QA_SOFTWARE')=='1' else [])+['--disable-accelerated-2d-canvas','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
 pages=[];errors=[]
 for i in range(2):
  p=b.new_page(viewport={'width':390 if i else 1100,'height':780 if i else 660},has_touch=bool(i),is_mobile=bool(i),reduced_motion='reduce')
  init(p)
  p.set_default_timeout(16000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(origin+'/fixture/'+str(i));pages.append(p)
  p.wait_for_timeout(700);p.screenshot(path=dest/f"hangar{i}.jpg")
  p.locator('#wing-mode').click()
 for p in pages:p.locator('#startButton').click()
 try:
  for p in pages:p.locator('#wing-panel[data-auto]').wait_for()
  # Capturing both WebGL frames can take longer than the cancellable timer
  # on software GPUs. Retain the offer evidence in the Canvas cases.
  if os.getenv('QA_3D')!='1':
   for i,p in enumerate(pages):p.screenshot(path=dest/f'offer{i}.jpg')
  if os.getenv('QA_CANCEL')=='1':
   pages[0].keyboard.press('x')
   for p in pages:p.get_by_role('button',name='Join queue',exact=True).wait_for()
   for p in pages:p.locator('#wing-join').click()
   for p in pages:p.locator('#wing-panel[data-auto]').wait_for()
  if os.getenv('QA_AUTO')!='1':
   for p in pages:p.locator('#wing-join').click()
  for p in pages:
   p.locator('#wing-panel[data-phase="joined"]').wait_for(timeout=22000)
   p.keyboard.down('Space')
   p.evaluate('F=[];D=[];L=[]')
  time.sleep(3)
  for i,p in enumerate(pages):p.screenshot(path=dest/f'pair{i}.jpg')
  if os.getenv('QA_BOSS')=='1':
   boxes=[p.locator('#gameCanvas').bounding_box() for p in pages]
   seen=set()
   for _ in range(230):
    data=pages[0].request.get(origin+'/report').json()
    for i,p in enumerate(pages):
     last=data[i]['frames'][-1]
     if last.get('boss'):
      box=boxes[i]
      p.mouse.move(box['x']+last['x']/720*box['width'],box['y']+.77*box['height'])
     tag='drop' if last['drop'] else 'kill' if last.get('kill') else 'boss' if last.get('boss') else ''
     if tag and (i,tag) not in seen:
      seen.add((i,tag))
      p.screenshot(path=dest/f'{tag}{i}.jpg')
    if all(x['frames'][-1].get('collected') for x in data):break
    time.sleep(.135)
   kills=[x['frames'][-1].get('kill') for x in data]
   print('Impact ticks',kills)
   assert kills[0] and kills[0]==kills[1]
   for pilot in data:
    f=pilot['frames']
    assert any(x.get('boss') for x in f) and any(x['drop'] for x in f)
    assert f[-1].get('collected') and f[-1]['loot']==next(x['loot'] for x in f if x['drop'])+1
  elif os.getenv('QA_DEATH')=='1':
   watching=int(os.getenv('QA_WATCH_TOUCH','0'))
   p=pages[watching]
   p.get_by_text('Spectate',exact=True).click()
   p.wait_for_selector('body.spectating #hud')
   p.wait_for_timeout(800);p.screenshot(path=dest/'watch.jpg')
   p.locator('#watch-exit').click()
   p.wait_for_selector('#startScreen')
  else:time.sleep(13 if os.getenv('QA_LATENCY')=='high' else 6)
  data=pages[0].request.get(origin+'/report').json()
  for pilot in data:
   f=pilot['frames'];g=sorted(y['at']-x['at'] for x,y in zip(f,f[1:]))
   if os.getenv('QA_GAP')=='1' and pilot is data[0]:
    assert max(g)>2100 and f[-1]['status']=='active' and f[-1]['tick']>380
   assert len(f)>25 and all(v['stage']==2 for v in f)
   assert any(v.get('peerShots') and v['shots'] for v in f) and pilot['retried']
   print(len(f),f[-1],g[int(len(g)*.95)],max(g))
  assert any(s['buff'] for s in data[0]['frames'])
  if os.getenv('QA_DEATH')=='1':assert ['watch',200,'watch'] in data[watching]['actions']
  if os.getenv('QA_3D')=='1':
   for p in pages:
    assert stats(p)['draw']>0 and p.locator('body.stage-3d').count()==1
  assert not errors,errors
 finally:
  for i,p in enumerate(pages):
   print('timing',i,stats(p))
   print(i,p.locator('#wing-label').text_content(),p.locator('body').get_attribute('class'))
   p.screenshot(path=dest/f'end{i}.jpg')
  data=pages[0].request.get(origin+'/report').json()
  (dest/'results.json').write_text(json.dumps(data))
  print([pilot['actions'][:18] for pilot in data],errors)
  b.close()
