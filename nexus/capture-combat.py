from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1200,'height':700})
 p.on('pageerror',lambda e:print(e))
 p.add_init_script("localStorage.setItem('nexus1cfg',JSON.stringify({quality:1}));")
 p.goto(Path('sheety-nexus.html').resolve().as_uri())
 p.locator('.primary').click()
 p.keyboard.down('ArrowRight')
 p.wait_for_function("parseInt(document.querySelector('#strip b').textContent.split(':')[1])>=10",timeout=90000)
 p.keyboard.up('ArrowRight')
 p.keyboard.press('q')
 p.mouse.move(720,358)
 p.keyboard.press('w')
 for i in range(4):
  if i==1:p.keyboard.press('e')
  p.screenshot(path=f'/tmp/strike{i}.png')
  p.wait_for_timeout(150)
 b.close()
