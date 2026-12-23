"""Signed flight recovery and stage continuity. Run against pilot-host.mjs with test Orbit assets."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
from pacing import flags

origin='http://127.0.0.1:4187'
out=Path(os.getenv('QA_OUT','/tmp/rejoin'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags)
 p=b.new_page(viewport={'width':915,'height':495},has_touch=True,is_mobile=True,reduced_motion='reduce')
 p.set_default_timeout(18000)
 errors=[];ops=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def observed(reply):
  if not reply.url.endswith('/authority'):return
  body=reply.request.post_data_json
  op=body.get('op',body['action'])
  if op not in ('input','wing'):ops.append((op,reply.status))
 p.on('response',observed)
 p.add_init_script("""navigator.getGamepads=()=>{
   const g=window.__k9?.state;if(!g)return []
   const r=g.phase==='return',p=g.player,t=r?(g.shard||g.pad):g.enemies[0]||p
   const x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z),m=d>(r?1:3)?1/d:0
   return [{axes:[x*m,z*m],buttons:[1,0,1,1].map(pressed=>({pressed}))}]
 }""")
 try:
  p.goto(origin+'/fixture/0')
  p.locator('#wing-mode').click()
  p.locator('#startButton').click()
  p.get_by_text('Searching for pilot',exact=True).wait_for()
  p.locator('#wing-solo').click()
  p.wait_for_selector('body.approaching')
  p.wait_for_timeout(550)
  p.reload()
  p.wait_for_timeout(2600)
  assert p.evaluate("JSON.parse(sessionStorage.getItem('abyss-expedition-v1'))?.op")=='offer'
  p.locator('#startButton').click()
  p.locator('#resumeStage').click()
  p.wait_for_selector('body.approaching')
  p.screenshot(path=out/'restored.jpg')
  assert ops.count(('start',200))==ops.count(('offer',200))==1
  frame=p.frame_locator('iframe')
  frame.locator('canvas').first.wait_for(timeout=35000)
  for _ in range(340):
   p.wait_for_timeout(325)
   if len(p.frames)<2:break
   mode=p.frames[1].evaluate('window.__k9?.mode')
   if mode=='film' and p.frames[1].evaluate('__k9.outbound'):
    assert p.frames[1].evaluate('__k9.state.phase')=='extracted'
    p.screenshot(path=out/'secured.jpg')
    assert frame.locator('#main').is_hidden()
    assert not frame.locator('dialog[open]').count()
    break
  p.locator('iframe').wait_for(state='detached')
  p.wait_for_selector('body.playing.verified-flight:not(.planet-active)')
  p.wait_for_timeout(1800)
  p.screenshot(path=out/'resumed.jpg')
  assert ops.count(('land',200))==ops.count(('space',200))==1
  assert p.locator('#hud-stage').text_content()=='5'
  assert not errors and not any(status>=400 for op,status in ops if op!='leave')
 finally:
  print(ops,errors,p.locator('#hud-stage-name').text_content())
  p.screenshot(path=out/'end.jpg')
  b.close()
