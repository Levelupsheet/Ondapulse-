from playwright.sync_api import sync_playwright
import os
from pathlib import Path
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN',pw.webkit.executable_path),headless=True)
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p.on('pageerror',lambda e: print(str(e)[:200]))
 assert p.evaluate("!!document.createElement('canvas').getContext('webgl2')")
 p.goto(Path('sheety-nexus-mobile.html').resolve().as_uri())
 p.locator('.primary').tap(timeout=8000)
 p.wait_for_selector('#skills span')
 p.locator('#skills button').first.tap()
 p.wait_for_function("/^[0-9]/.test(document.querySelector('#skills span').innerText)")
 p.screenshot(path='evidence/WebKit-portrait.jpg')
 print('WebKit portrait cast passed')
 p.set_viewport_size({'width':844,'height':390})
 p.locator('#pause').tap()
 p.get_by_text('Leave match').tap()
 print('WebKit landscape rotation, pause and exit passed')
 b.close()
