from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1440,'height':810})
 p.on("pageerror",lambda e:print(e))
 p.goto(Path(sys.argv[1]).resolve().as_uri())
 p.wait_for_selector('.roster button')
 p.wait_for_timeout(850)
 def snap(name):
  p.screenshot(path=sys.argv[2]+'-'+name+'.png',timeout=30000)
 snap("roster")
 p.locator('.primary').click()
 p.wait_for_timeout(2700)
 snap('base')
 p.keyboard.press('m')
 p.wait_for_timeout(900)
 snap('overview')
 if '--combat' in sys.argv:
  p.mouse.click(720,405)
  p.keyboard.press('m')
  p.wait_for_function("parseInt(document.querySelector('#strip b').textContent.split(':')[1])>=21",timeout=90000)
  p.mouse.move(773,412)
  p.keyboard.press('q')
  p.wait_for_timeout(430)
  p.keyboard.press('e')
  snap('combat')
 b.close()
