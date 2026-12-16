"""Run against a guest host with Orbit's dist-test. Uses ordinary practice input."""
from playwright.sync_api import sync_playwright
from pacing import flags
import os

origin = os.getenv('QA_GUEST', 'http://127.0.0.1:4228')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'), args=flags)
    for mobile in (True, False):
        errors = []
        page = browser.new_page(viewport={'width':390,'height':760} if mobile else {'width':1050,'height':640},
                                has_touch=mobile, is_mobile=mobile, reduced_motion='reduce')
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.goto(origin + '/orbit/planet.html?backend=webgl')
        page.locator('#main').click()
        page.locator('#ui').wait_for(timeout=60000)
        assert page.evaluate('__k9.look.angle') == 0
        if mobile:
            cdp = page.context.new_cdp_session(page)
            def point(selector, number):
                box = page.locator(selector).bounding_box()
                return dict(id=number, x=box['x']+box['width']/2, y=box['y']+box['height']/2)
            def send(action, points):
                cdp.send('Input.dispatchTouchEvent', dict(type='touch'+action, touchPoints=points))
            joy = point('#stick',1)
            fire = point('[data-button="1"]',3)
            send('Start',[joy,dict(id=2,x=130,y=256),fire])
            joy['y'] -= 42
            send('Move',[joy,dict(id=2,x=316,y=300),fire])
            page.wait_for_timeout(770)
            send('End',[])
            assert page.evaluate('__k9.state.player.x > 0 && __k9.state.player.ready[0]>0')
            page.set_viewport_size({'width':844,'height':390})
        else:
            page.mouse.move(300,285)
            page.mouse.down(button='right')
            page.mouse.move(481,314,steps=3)
            page.mouse.up(button='right')
        assert page.evaluate('__k9.look.angle < -.8 && __k9.look.pitch > 0')
        page.keyboard.press('r')
        assert page.evaluate('__k9.look.angle===0 && __k9.look.pitch===0')
        page.locator('#pause').click()
        page.locator('#options summary').click()
        page.locator('#view').select_option('tactical')
        page.locator('#main').click()
        page.locator('#ui').wait_for()
        assert page.evaluate('__k9.look===null')
        page.reload()
        assert page.locator('#view').input_value() == 'tactical'
        assert not errors, errors
        print('touch' if mobile else 'mouse', 'camera, center and saved overhead passed')
        page.close()
    browser.close()
