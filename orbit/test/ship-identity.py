"""Run against a packaged test build (VITE_ABYSS_HULL_V4=1, Orbit test mode)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,time,subprocess,sys
from urllib.request import urlopen
from pacing import flags

out=Path(os.getenv('QA_OUT','/tmp/ship-art'))
out.mkdir(exist_ok=True,parents=True)
origin='http://127.0.0.1:4356'
server=subprocess.Popen(['node','server.js'],cwd=sys.argv[1],env=dict(os.environ,PORT='4356'))
def check(browser,n,color):
    page=browser.new_page(viewport={'width':412,'height':770},has_touch=True,is_mobile=True)
    page.set_default_timeout(40000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text[:175]) if e.type=='error' else None)
    art=[]
    page.on('response',lambda r:art.append((r.url.split('/')[-1],r.status)) if '/Sprites/playerShip' in r.url or '.glb' in r.url else None)
    page.goto(f'{origin}/orbit/planet.html?hull={n}&paint={color}&backend=webgl')
    page.locator('#main').click()
    def wait(condition):
        end=time.monotonic()+50
        while time.monotonic()<end:
            if page.evaluate(condition):return
            if errors:break
            page.wait_for_timeout(90)
        raise AssertionError((condition,errors,page.locator('#desc').text_content()))
    wait("window.__k9?.mode==='film'&&__k9.cinema>.04")
    assert page.evaluate('__k9.identity.flightMesh&&__k9.identity.visible')
    page.screenshot(path=out/f'entry-{n}-{color}.jpg',quality=89)
    page.locator('#skip').click()
    wait("window.__k9?.mode==='play'&&__k9.identity?.gear")
    page.screenshot(path=out/f'landed-{n}-{color}.jpg',quality=92)
    identity=page.evaluate('__k9.identity')
    assert identity=={'flightMesh':True,'visible':True,'gear':True,'name':f'Hull {n} / {color}'},identity
    ext='jpg' if n==1 and color=='green' else 'png'
    assert art==[(f'playerShip{n}_{color}.{ext}',200)],art
    assert not errors,errors
    print(n,color,art,identity,flush=True)
    page.close()
try:
    for _ in range(90):
        try:
            with urlopen(origin+'/healthz',timeout=.4):break
        except OSError:time.sleep(.1)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags)
        for n in (2,1,3):
            for color in ('orange','blue','green','purple','red'):
                check(browser,n,color)
        browser.close()
finally:
    server.terminate()
    server.wait(timeout=10)
