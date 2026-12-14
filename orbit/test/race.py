"""Exercise a packaged /quantum on loopback. No modifications to the racing clock or game state."""
import argparse
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--port',type=int,default=8044)
parser.add_argument('--backend',choices=['webgl','webgpu'],default='webgl')
parser.add_argument('--webkit',action='store_true')
parser.add_argument('--mobile',action='store_true')
parser.add_argument('--software',action='store_true')
parser.add_argument('--short',action='store_true')
parser.add_argument('--out',type=Path,default=Path('/tmp/gateway'))
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    flags=[]
    if args.software:
        flags+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']
        if args.backend=='webgpu':
            flags+=['--enable-unsafe-webgpu','--enable-features=Vulkan','--disable-vulkan-surface','--use-vulkan=swiftshader']
    browser=(pw.webkit.launch(executable_path=os.getenv('WEBKIT_BIN')) if args.webkit else
             pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags))
    w,h=(740,380) if args.mobile else (1000,600)
    page=browser.new_page(viewport={'width':w,'height':h},is_mobile=args.mobile,has_touch=args.mobile)
    errors=[]
    page.on('pageerror',lambda e:errors.append((e.stack or str(e))[:900]))
    page.on('console',lambda e:errors.append(e.text[:150]) if e.type=='error' or 'used in submit' in e.text else None)
    page.add_init_script("localStorage.setItem('qs1options',JSON.stringify({quality:%d,auto:true,perf:false}))"%(0 if args.mobile else 2))
    page.set_default_timeout(85000)
    response=page.goto(f'http://127.0.0.1:{args.port}/quantum?backend={args.backend}')
    assert response.status==200
    def shot(label):
        # Injecting a caret stylesheet to take a WebKit screenshot triggers a CSP warning.
        # Run the WebKit policy test without screenshot injection.
        if not args.webkit:
            page.screenshot(path=args.out/(label+'.jpg'),quality=90,caret='initial')
    page.wait_for_selector('#nav button.main')
    page.wait_for_timeout(2800)
    renderer=page.locator('#view canvas').get_attribute('data-backend')
    print(browser.version,renderer)
    assert renderer==('WebGPU' if args.backend=='webgpu' else 'WebGL2')
    shot('hangar')
    page.locator('#nav .main').click()
    page.locator('article select').nth(1).select_option('0')
    page.locator('article button.main').click()
    page.wait_for_selector('#hud')
    shot('grid')
    if args.mobile and not args.webkit:
        session=page.context.new_cdp_session(page)
        targets=[page.locator('#'+s).bounding_box() for s in ('gas','boost','joy')]
        points=[dict(x=r['x']+r['width']*.5,y=r['y']+r['height']/2,id=i) for i,r in enumerate(targets)]
        session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=points))
        assert page.locator('#touch .held').count()==2
    else:
        page.keyboard.down('w')
        page.keyboard.down('Space')
    for i in range(180):
        if int(page.locator('#speed strong').inner_text())>120:
            break
        page.wait_for_timeout(250)
    else:
        raise RuntimeError('Did not accelerate')
    shot('boost')
    if args.mobile and not args.webkit:
        session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    else:
        page.keyboard.up('Space')
    page.wait_for_timeout(2100)
    shot('race')
    if not args.short:
        page.keyboard.press('Escape')
        page.wait_for_selector('article')
        shot('pause')
        page.keyboard.press('Escape')
        page.wait_for_selector('#menu:not([hidden]) article h2',timeout=360000)
        print(page.locator('article').inner_text())
        shot('results')
        page.get_by_role('button',name='Hangar',exact=True).click()
        page.wait_for_selector('#nav .main')
        page.wait_for_timeout(1000)
        shot('return')
        assert page.locator('#nav a').first.get_attribute('href')=='https://www.sheethole.net/#universe'
    assert not errors,errors[:4]
    browser.close()
