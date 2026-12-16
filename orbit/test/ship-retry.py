"""Exercise a real load failure and retry on a local packaged selected-hull test build."""
import os,sys,subprocess,time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
from pacing import flags

out=Path(os.getenv('QA_OUT','/tmp/ship-retry'))
out.mkdir(exist_ok=True,parents=True)
origin='http://127.0.0.1:4361'
server=subprocess.Popen(['node','server.js'],cwd=sys.argv[1],env=dict(os.environ,PORT='4361'))
try:
    for _ in range(90):
        try:
            with urlopen(origin+'/healthz',timeout=.4):break
        except OSError:time.sleep(.1)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags)
        p=browser.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
        p.set_default_timeout(40000)
        target='/Sprites/playerShip1_green.jpg'
        art=[]
        errors=[]
        p.on('request',lambda r:art.append(r.url) if '/Sprites/playerShip' in r.url or '.glb' in r.url else None)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('**'+target,lambda r:r.fulfill(status=503,body='Asset unavailable'))
        p.goto(origin+'/orbit/planet.html?hull=1&paint=green&backend=webgl')
        p.locator('#main').click()
        p.get_by_role('button',name='Retry',exact=True).wait_for()
        assert p.evaluate('__k9.mode')=='error' and art==[origin+target],art
        p.screenshot(path=out/'missing.jpg')
        p.unroute('**'+target)
        p.get_by_role('button',name='Retry',exact=True).click()
        p.locator('#letter').wait_for()
        p.screenshot(path=out/'restored.jpg')
        p.locator('#skip').click()
        p.locator('#ui').wait_for()
        p.screenshot(path=out/'landed.jpg')
        identity=p.evaluate('__k9.identity')
        assert identity==dict(visible=True,gear=True,name='Hull 1 / green',flightMesh=True),identity
        assert art==[origin+target]*2 and p.locator('canvas').count()==1,(art,errors)
        assert not errors,errors
        print('Expected 503, retry, selected JPEG hull and gear, one canvas, no substitutions',identity)
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=10)
