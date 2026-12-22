import os,subprocess
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:4668/'
# Run from a packaged portal directory containing both game distributions.
server=subprocess.Popen(['node','portal.mjs'],env=dict(os.environ,PORT='4668'))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for name,w,h,dest in [('phone',390,844,'nexus'),('desktop',1140,700,'quantum')]:
   p=b.new_page(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500)
   p.set_default_timeout(60000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.on('requestfailed',lambda r: print('Request',r.url,r.failure))
   p.route('https://**/*',lambda r:r.fulfill(json={'registeredMembers':0},headers={'Access-Control-Allow-Origin':url[:-1],'Access-Control-Allow-Credentials':'true'}))
   p.route('**/horizon.mp4',lambda r:r.abort())
   p.goto(url,wait_until='domcontentloaded')
   p.wait_for_selector('.enter')
   p.wait_for_timeout(500)
   assert p.evaluate("document.querySelector('#horizon-poster').naturalWidth===1600")
   p.screenshot(path='/tmp/'+name+'-landing.jpg')
   print(name,'cold load with video blocked, poster OK')
   p.goto(url+'#universe')
   p.wait_for_selector('.space-3d')
   p.wait_for_selector('.pod-label')
   p.wait_for_timeout(750)
   assert not p.locator('[href*="cheat.sheethole.net"]').count()
   assert p.locator('.pod-label').count()==6 and p.locator('.card').count()==6
   p.screenshot(path='/tmp/'+name+'-station.jpg')
   p.evaluate("document.querySelector('#destination-quantum').scrollIntoView({block:'center',behavior:'instant'})")
   p.wait_for_timeout(600)
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.screenshot(path='/tmp/'+name+'-destinations.jpg')
   print(name,'six destinations, no horizontal overflow')
   p.locator('#destination-'+dest+' .launch').evaluate('a=>a.click()')
   p.wait_for_selector('.warp-active',state='attached')
   print(name,'warp activated')
   p.wait_for_url(url+dest,wait_until='domcontentloaded',timeout=90000)
   if dest=='nexus':p.wait_for_selector('.roster button')
   print('opened',p.url,p.title(),errors)
   assert not errors
   p.close()
  b.close()
finally:
 server.terminate()
 server.wait()
