"""Exercise an actual packaged portal. Run with the package directory as argument."""
import os, subprocess, sys
from playwright.sync_api import sync_playwright

url='http://127.0.0.1:4671'
server=subprocess.Popen(['node','portal.mjs'],cwd=sys.argv[1],env=dict(os.environ,PORT='4671'))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for mobile in (True,False):
   p=b.new_page(viewport={'width':390,'height':844} if mobile else {'width':1280,'height':800},is_mobile=mobile,has_touch=mobile,**({'user_agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1'} if mobile else {}))
   errors=[]
   loads=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.on('request',lambda r:loads.append(r.url) if '/nexus-hd/' in r.url else None)
   p.on('console',lambda m:print(m.type,m.text[:140]) if m.type=='error' else None)
   p.route('https://**/*',lambda r:r.fulfill(json={'registeredMembers':0},headers={'Access-Control-Allow-Origin':url,'Access-Control-Allow-Credentials':'true'}))
   p.set_default_timeout(90000)
   if mobile:
    p.route('**/horizon.mp4',lambda r:r.abort())
    p.goto(url+'/',wait_until='domcontentloaded')
    p.wait_for_selector('#horizon-poster')
    assert p.locator('#horizon-poster').evaluate('img=>img.decode().then(()=>img.naturalWidth>0)')
    p.wait_for_timeout(650)
    p.screenshot(path='/tmp/Nexus-landing.jpg')
    p.goto(url+'/#universe',wait_until='domcontentloaded')
    p.wait_for_selector('.space-3d')
    p.locator('#destination-nexus').evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
    p.wait_for_timeout(2400)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.screenshot(path='/tmp/Nexus-galaxy.jpg',quality=96)
    for low in (False,True,False):
     if low:
      p.locator('#universe-quality').evaluate("e=>{e.value='low';e.dispatchEvent(new Event('change'))}")
     p.locator('#destination-nexus .preview-open').evaluate('e=>e.click()')
     p.wait_for_selector('#project-preview[open] #preview-galaxy')
     if low:
      p.wait_for_selector('#preview-galaxy canvas[data-scene]')
      assert p.locator('#preview-galaxy .space-backdrop:visible').count()==0
      p.wait_for_timeout(900)
      p.screenshot(path='/tmp/Nexus-fallback.jpg')
     else:
      p.wait_for_selector('#preview-galaxy .space-backdrop')
      p.wait_for_timeout(1100)
      p.screenshot(path='/tmp/Nexus-preview.jpg',quality=96)
     if not low and p.evaluate('window.second===true'):break
     p.locator('#project-preview form button').click()
     if low:
      p.locator('#universe-quality').evaluate("e=>{e.selectedIndex=0;e.dispatchEvent(new Event('change'));window.second=true}")
     p.wait_for_selector('body > .space-backdrop')
    print('Galaxy, close, Low fallback and reopen passed')
    p.locator('#preview-action .launch').click()
    p.wait_for_selector('.warp-active',state='attached')
    p.wait_for_url(url+'/nexus',wait_until='domcontentloaded')
   else:
    p.goto(url+'/#universe',wait_until='domcontentloaded')
    p.wait_for_selector('.space-3d')
    p.locator('#destination-nexus .scene').click()
    p.wait_for_selector('#preview-galaxy .space-backdrop')
    p.wait_for_timeout(900)
    p.screenshot(path='/tmp/Nexus-desktop.jpg',quality=95)
    p.keyboard.press('Escape')
    p.wait_for_selector('body > .space-backdrop')
    p.goto(url+'/nexus')
   p.wait_for_selector('.roster button')
   assert not loads and not errors,(loads,errors)
   if mobile:
    assert p.locator('.hdShortcut').count()==0
    p.locator('.primary').click()
    p.wait_for_selector('#skills span')
    assert not loads and not errors,(loads,errors)
    print('Phone warp to compact match, zero HD requests')
   else:
    assert p.locator('.hdShortcut').count()==1
    p.locator('.hdShortcut').click()
    action=p.locator('.hdAction')
    action.evaluate('e=>{e.click();e.click()}')
    p.locator('#hdMessage').filter(has_text='Cancelled').wait_for()
    print('Install cancelled safely')
    p.route('**/nexus-hd/**',lambda r:r.fulfill(body=b'bad',content_type='image/png'),times=1)
    action.click()
    p.locator('#hdMessage').filter(has_text='HD unavailable').wait_for()
    print('Corrupt response rejected')
    loads.clear()
    action.click()
    p.locator('#hdMessage').filter(has_text='Active on').wait_for()
    assert len(loads)==16 and not errors,(len(loads),errors)
    print('All 16 assets fetched, verified and active')
    p.screenshot(path='/tmp/Nexus-settings.jpg',quality=94)
    p.reload()
    p.locator('.hdShortcut').filter(has_text='✓').wait_for()
    assert len(loads)==16 and not errors,(len(loads),errors)
    print('Restored from browser cache with zero additional requests')
    p.locator('.primary').click()
    p.wait_for_selector('#skills span')
    p.wait_for_timeout(1000)
    p.screenshot(path='/tmp/Nexus-base.jpg',quality=95)
    assert not errors,errors
    p.reload()
    p.locator('.hdShortcut').filter(has_text='✓').wait_for()
    p.locator('.hdShortcut').click()
    with p.expect_navigation(): action.click()
    p.wait_for_selector('.roster button')
    assert p.evaluate("caches.keys().then(keys=>!keys.some(k=>k.startsWith('nexus-hd-')))")
    assert not errors,errors
    print('Desktop match and HD removal passed')
   p.close()
  b.close()
finally:
 server.terminate()
 server.wait()
