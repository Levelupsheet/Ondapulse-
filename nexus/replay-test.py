"""Accelerate only a temporary copy. Never add simulation hooks to the game distribution."""
from pathlib import Path
import os, tempfile
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    page = Path(tmp)/'simulation.html'
    client = Path('sheety-nexus.html').read_text()
    hook = """window.driveAi = ()=>{
      game=create([0,1,2,3])
      roster=game.units.slice(0,4).map(u=>heroes[u.pick].name)
      for(let i=0;i<21600 && game.winner<0;i++)tick(game)
      return game.time
    }
    """
    page.write_text(client.replace('window.onresize = resize',hook+'window.onresize = resize'))
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':960,'height':600})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("localStorage.setItem('nexus1cfg',JSON.stringify({quality:1}))")
    p.goto(page.as_uri())
    p.locator('.kit button').first.click()
    p.get_by_text('Back',exact=True).click()
    p.locator('.primary').click()
    p.wait_for_selector('#skills span')
    p.keyboard.press('Tab')
    p.locator('#score tbody tr').last.wait_for()
    assert p.locator('#score tbody tr').count()==4
    p.keyboard.press('Tab')
    print('Simulated duration',p.evaluate('driveAi()'))
    p.get_by_text('Replay',exact=True).wait_for()
    assert p.locator('.modal tbody tr').count()==4
    assert 'NaN' not in p.locator('.modal').inner_text()
    p.screenshot(path='evidence/Results.jpg')
    p.get_by_text('Replay',exact=True).click()
    p.wait_for_selector('#skills span')
    p.locator('#pause').click()
    p.get_by_text('Leave match').click()
    p.get_by_text('Profile',exact=True).click()
    assert p.locator('.recent').count()==1
    p.screenshot(path='evidence/Profile.jpg')
    p.get_by_text('Back',exact=True).click()
    assert p.locator('.roster button').count()==8
    assert not errors,errors
    print('Ability details, scoreboard, AI result, replay, exit, guest history and roster passed')
    b.close()
