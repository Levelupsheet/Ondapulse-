from playwright.sync_api import sync_playwright
from pathlib import Path
import os
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])

import sys
for mobile in (False, True):
 p=b.new_page(viewport=dict(width=844 if mobile else 1060,height=390 if mobile else 650),has_touch=mobile,is_mobile=mobile)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text[:180]) if e.type=='error' else None)
 p.add_init_script("""localStorage.setItem('nexus1cfg',JSON.stringify({perf:true,quality:1}));""")
 p.goto(sys.argv[1] if len(sys.argv)>1 else Path('sheety-nexus-mobile.html' if mobile else 'sheety-nexus.html').resolve().as_uri())
 p.wait_for_selector('.roster button',timeout=18000)
 for i in range(8):
  p.locator('.roster button').nth(i).click()
  assert p.locator('.kit button').count()==6
 p.locator('.intro select').first.select_option('1')
 p.locator('.primary').click()
 p.wait_for_timeout(1300)
 if mobile:
  p.wait_for_selector('#skills span')
  p.locator('#skills button').first.tap()
  p.locator('#pingBtn').tap()
  p.locator('#ping button').first.tap()
 else:
  p.mouse.click(680,340)
  p.keyboard.press('q')
  p.keyboard.press('1')
 p.wait_for_timeout(1800)
 print('mobile',mobile,p.locator('#perf').inner_text(),p.locator('#skills').inner_text(),flush=True)
 p.screenshot(path='/tmp/nx'+str(mobile)+'.jpg')
 print('errors',errors,flush=True)
 assert not errors
 p.locator('#pause').click()
 p.get_by_text('Leave match').click()
 assert p.locator('.roster button').count()==8
 if mobile:
  p.set_viewport_size(dict(width=390,height=844))
  p.wait_for_timeout(500)
  p.screenshot(path='/tmp/nxportrait.jpg')
  assert p.locator('.primary').is_visible()
  p.locator('.primary').tap()
  p.wait_for_selector('#skills span')
  p.locator('#skills button').first.tap()
  p.wait_for_function("/^[0-9]/.test(document.querySelector('#skills span').innerText)")
  p.screenshot(path='/tmp/phonefight.jpg')
  print('Portrait combat cast passed')
  p.set_viewport_size(dict(width=1024,height=768))
  p.locator('#pause').tap()
  p.get_by_text('Leave match').tap()
  p.locator('.primary').tap()
  p.wait_for_selector('#skills span')
  p.locator('#skills button').first.tap()
  p.wait_for_function("/^[0-9]/.test(document.querySelector('#skills span').innerText)")
  p.screenshot(path='/tmp/tablet.jpg')
  print('1024x768 emulated tablet match and touch cast passed',flush=True)
 else:
  p.evaluate('''() => { window.pad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});document.activeElement.blur() }''')
  p.wait_for_timeout(600)
  old=p.evaluate("document.activeElement.innerText")
  p.evaluate("pad.buttons[13].pressed=true")
  p.wait_for_timeout(700)
  assert old!=p.evaluate("document.activeElement.innerText")
  print('Simulated D-pad focus changed')
  p.evaluate('pad.buttons[13].pressed=false')
  p.locator('.intro select').first.select_option('1')
  p.locator('.primary').click()
  p.wait_for_selector('#skills span')
  p.evaluate('pad.axes=[1,0,1,0];pad.buttons[4].pressed=true;pad.buttons[14].pressed=true')
  p.wait_for_function("document.querySelector('#skills span').textContent.match(/[0-9]/)")
  p.wait_for_function("document.querySelector('#talents').innerText.includes('Reach')")
  p.evaluate('pad.axes=[0,0,0,0];pad.buttons[4].pressed=false;pad.buttons[14].pressed=false;pad.buttons[9].pressed=true')
  p.get_by_text('Leave match').wait_for()
  print('Simulated LB cast, talent and pause passed',flush=True)
 assert not errors,errors
 p.close()
b.close()
