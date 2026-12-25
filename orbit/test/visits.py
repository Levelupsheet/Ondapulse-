"""Requires a --mode test bundle, Playwright, and the isolated visit-host.mjs fixture."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json
origin='http://127.0.0.1:8083'
output=Path(os.environ.get('VISIT_OUT','/tmp/visits'))
output.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    p=b.new_page(viewport={'width':720,'height':390},is_mobile=True,has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:150]))
    p.set_default_timeout(65000)
    p.add_init_script("""navigator.getGamepads=()=>{
      const g=window.__k9?.state;if(!g)return []
      let r=g.phase==='return',p=g.player,t=r?(g.shard||g.pad):g.enemies[0]||p
      let x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z),m=d>(r?1:3)?1/d:0
      return [{axes:[x*m,z*m],buttons:[1,0,1,1].map(pressed=>({pressed}))}]
    }""")
    for i in range(1+int(os.environ.get('VISIT_COUNT','10'))):
        # First visit exercises a broken asset, then ten independent authorized round trips.
        if not i:
            p.route('**/*.glb',lambda r:r.abort())
        p.goto(origin)
        a=p.frame_locator('iframe')
        if not i:
            a.get_by_text('Link interrupted').wait_for()
            a.locator('#back').click()
            p.unroute('**/*.glb')
        else:
            if i==1:
                a.locator('#letter').wait_for()
                p.wait_for_timeout(2000)
                p.screenshot(path=output/'entry.jpg',quality=90)
            a.locator('#ui, #panel[open] #title').first.wait_for(state='attached')
            p.frames[1].wait_for_function("['play','paused','error'].includes(window.__k9?.mode)")
            if i==2:
                # A slow initial frame can also suspend play via the server lease.
                a.locator('#pause').evaluate('(button)=>{if(!document.querySelector("dialog[open],.ak-sheet.is-open"))button.click()}')
                a.locator('#pause-sheet.is-open').wait_for()
                p.wait_for_timeout(2100)
                p.frames[1].goto(p.frames[1].url)
                p.frames[1].wait_for_function("['play','paused','error'].includes(window.__k9?.mode)")
            for j in range(360):
                p.wait_for_timeout(360)
                mode,phase,wave=p.frames[1].evaluate('()=>[__k9.mode,__k9.state.phase,__k9.state.wave]')
                if mode=='paused':
                    a.locator('#resume').evaluate('button=>button.click()')
                if mode in ('error','result') or phase=='extracted':
                    break
            print(i,mode,phase,wave,errors,flush=True)
            if i==1 or phase!='extracted':
                p.screenshot(path=output/('result'+str(i)+'.jpg'),quality=90)
            assert mode=='film' and phase=='extracted' and not errors
            resources=p.frames[1].evaluate('()=>__k9.resources')
            print('before departure',resources,flush=True)
            assert resources['canvases']==1 and resources['geometries']>0 and resources['textures']>0
            assert a.locator('#back').is_hidden()
            assert a.locator('#main').is_hidden()
            assert p.frames[1].evaluate('[__k9.shipNumber,__k9.paint]')==[1,'blue']
            assert p.frames[1].evaluate('__k9.outbound')
        p.wait_for_selector('iframe',state='detached')
        assert len(p.frames)==1 and not p.locator('canvas').count()
        data=p.evaluate('window.restored')
        assert data['space']['stage']==2 and data['space']['loot']==31
        inv=p.request.get(origin+'/inventory').json()
        assert inv['progression']['shards']==106+i
        totals=inv['progression'].get('artifacts',{})
        if i:
            assert list(totals.values())==[i,i,i] and inv['dropped']
            assert sorted(data['receipt']['items'])==[0,1,2]
        else:
            assert not totals and not data['receipt']
        print('returned',i,totals,flush=True)
        if i: p.evaluate("localStorage.setItem('k9.calm','1')")
    b.close()
