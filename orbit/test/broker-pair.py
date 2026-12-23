"""Start two isolated browser processes, clear real solo waves and join a wing."""
from pathlib import Path
import json
import os
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

base='http://127.0.0.1:4282'
out=Path(os.getenv('QA_OUT','/tmp/abyss-broker'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browsers=[]
    players=[]
    errors=[]
    def summary():
        with urlopen(base+'/report',timeout=8) as response:
            return json.load(response)
    def profile(p):
        return p.evaluate("async()=>await (await fetch('/api/sheet/profile')).json()")
    try:
        full=os.getenv('QA_BOSS')=='1'
        for i in range(2):
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=[
                '--disable-accelerated-2d-canvas','--disable-backgrounding-occluded-windows',
                '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-gpu'])
            browsers.append(b)
            p=b.new_page(viewport={'width':420,'height':768},reduced_motion='reduce')
            players.append(p)
            p.on('pageerror',lambda e:errors.append(str(e)[:100]))
            p.goto(base+'/fixture/'+str(i))
            user=profile(p)
            print(i,user.get('displayName'),user.get('pointsBalance'),user.get('shards'),user.get('ship'))
            assert user.get('signedIn') and user['displayName']=='Pilot '+str(i)
            assert user['shards']==9000 and user['pointsBalance']==65+i and user['rewardsEnabled']
            if full:p.goto(base+'/?render=2d')
            p.locator('#wing-mode').click()
        for p in players:
            p.locator('#startButton').click()
            p.locator('dialog[open]').get_by_role('button',name='Resume stage').click()
        for p in players:
            p.wait_for_selector('body.playing')
            p.keyboard.down('Space')
        boxes=[p.locator('#gameCanvas').bounding_box() for p in players]
        last=[None,None]
        started=time.monotonic()
        joined=set()
        while time.monotonic()-started<280:
            pilots=summary()
            for i,p in enumerate(players):
                data=pilots[i]
                frame=data['last']
                if not frame:continue
                phase=(frame['phase'],frame.get('boss'),frame['status'],data['actions'][-1],bool(data['paired']))
                if phase!=last[i]:
                    print(round(time.monotonic()-started),i,phase,frame['stage'],frame['tick'],frame['loot'],flush=True)
                    last[i]=phase
                if data['paired'] and i not in joined:
                    joined.add(i)
                    p.keyboard.up('Space')
                    p.keyboard.down('Space')
                box=boxes[i]
                scale=min(box['width']/720,box['height']/1280)
                # V15 sweeps a singularity through the back line during solo waves. Climb out of
                # its lane and keep the aim moving: a stationary aim point lets the pull win.
                dodge=frame.get('core')
                sway=(5 if int(time.monotonic()*20)%2 else -5) if dodge else 0
                x=box['x']+box['width']/2+(frame['aim']+sway-360)*scale
                y=box['y']+box['height']/2+((380 if dodge else 1090)-640)*scale
                p.mouse.move(x,y)
            if full:
                if all('after' in d for d in pilots):break
            elif all(d['paired']>=80 and d['simultaneous'] for d in pilots):break
            if any(d['last'].get('status') in ('death','abandoned','timeout') for d in pilots):break
            time.sleep(.10)
        for i,p in enumerate(players):
            p.screenshot(path=out/f'wing{i}.jpg',quality=86)
        pilots=summary()
        assert len(joined)==2
        assert [p['destination'] for p in pilots]==[5,6]
        if full:
            assert pilots[0]['impact']==pilots[1]['impact']>0
        for i,d in enumerate(pilots):
            account=profile(players[i])
            assert account['shards']==9000+d['soloLoot'],(account['shards'],d['soloLoot'])
            assert account['displayName']=='Pilot '+str(i)
            if full:
                print(i,d['wingBoss'],d['impact'],d['before'],d['after'],account['shards'])
                assert d['wingBoss']=='lancer' and d['after']==d['before']+1
            assert d['paired']>=80 and d['simultaneous']
            assert d['last']['stage']==5 and d['last']['other']>0 and d['last']['hp']>0
            assert d['last']['status']=='active'
        assert not errors,errors
        print('PASS separate sign-ins, full solo clears, lower destination, automatic transfer and paired fire')
    finally:
        data=summary()
        (out/'summary.json').write_text(json.dumps(data,indent=2))
        for i,p in enumerate(players):
            print('end',i,p.locator('body').get_attribute('class'),data[i]['paired'],data[i]['last'],flush=True)
            p.screenshot(path=out/f'end{i}.jpg',quality=85)
        for b in browsers:b.close()
