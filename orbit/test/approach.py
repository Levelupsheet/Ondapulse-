"""Exercise a real guest trip on loopback. Requires Playwright and installed
flight dependencies. Build Orbit with vite build --mode test --outDir dist-test.
The disposable flight build only seeds the stage boundary. No production hooks.
"""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("flight", type=Path)
parser.add_argument("--out", type=Path, default=Path("/tmp/approach"))
parser.add_argument("--mission", action="store_true", help="Play stage four from the first wave with deterministic input")
parser.add_argument("--stage", type=int, choices=(4,8), default=4, help="Starting stage for a full mission")
parser.add_argument("--cycles", type=int, default=0, help="Repeat a DPR 3 return on the same flight and WebGL context")
parser.add_argument("--webkit" , action="store_true")
parser.add_argument("--recovery", action="store_true", help="Run the WebGL 2 context-loss case only")
args = parser.parse_args()
source = args.flight.resolve()
args.out.mkdir(parents=True, exist_ok=True)
orbit = Path(__file__).resolve().parents[1] / "dist-test"
port = int(os.getenv("QA_APPROACH_PORT", "4195"))
origin = f"http://127.0.0.1:{port}"


def build(root):
    for pattern in ["*.js", "*.json", "style.css", "SheeTyGame.html"]:
        for path in source.glob(pattern):
            shutil.copy2(path, root)
    shutil.copytree(source / "src", root / "src")
    for name in ("node_modules", "public"):
        (root / name).symlink_to(source / name, target_is_directory=True)
    module = root / "src/local-session.js"
    needle = " let advance=false"
    assert needle in module.read_text()
    fixture = """
 window.sim=sim;
 window.boundary=n=>{
  Object.assign(sim,enableEncounters(createSimulation(501,ship.color,n,8,1)));
  sim.loot=104;
  sim.tick=350;
  Object.assign(sim.encounter,{phase:'choice',cleared:n,nextStage:n+1,until:1190});
 };
"""
    if args.mission:
        # Fixed loadout and controller only. Do not set HP, score, stage transitions or rewards.
        fixture = """
 window.sim=sim;
 input=()=>{
  const target=sim.boss||sim.enemies.find(e=>e.y<990);
  const x=target?target.x+target.width/2:360+200*Math.sin(sim.tick/45);
  // Closing the range on a teleport shortens projectile travel. A common
  // ship following the Rift Leviathan from the back line dies at seed 123.
  const y=sim.boss?.kind==='rift'?730:1090;
  return {dx:0,dy:0,fire:true,target:{x:Math.max(0,Math.min(720,x)),y}};
 };
"""
        module.write_text(module.read_text().replace('createSimulation(seed,ship.color)', f"createSimulation(123,ship.color,{args.stage},18,3)"))
    module.write_text(module.read_text().replace(needle, fixture + needle))
    if args.cycles or args.mission:
        # A randomized rarity made the mission test alternate between death
        # and success. Use a common ship for Rift and an epic for continuity.
        paint='red' if args.mission and args.stage==8 else 'orange'
        selector = root / "src/shipSelector.js"
        text = selector.read_text()
        assert "const ship=getRandomShip();" in text
        selector.write_text(text.replace("const ship=getRandomShip();",f"const ship=ships.find(s=>s.shipNum===2&&s.color==='{paint}');"))
    env = dict(os.environ, VITE_ABYSS_PWA="1", VITE_ABYSS_PLANET="1", VITE_ABYSS_ENCOUNTERS="1",
               SHEETY_ORBIT_DIST=str(orbit))
    subprocess.run(["npm", "run", "build"], cwd=root, env=env, check=True)


def recovery(browser):
    """A restored renderer must be visible above the last fallback frame."""
    page = browser.new_page(viewport={"width": 390, "height": 744},
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(75000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""localStorage.setItem('abyss.settings.v1',
        JSON.stringify({quality:'high'}))""")
    page.goto(origin + "/?render=3d")
    page.locator("#spin-button").click()
    page.locator("#startButton").click()
    page.wait_for_selector("body.playing.stage-3d")
    page.locator("#abyss-intro").wait_for(state="hidden")
    page.keyboard.down("Space")
    page.wait_for_timeout(3000)

    def check(name, opacity):
        assert page.locator("#gameCanvas").evaluate("c=>getComputedStyle(c).opacity") == opacity
        page.screenshot(path=args.out / (name + ".jpg"), quality=94)

    check("3d", "0")
    page.evaluate("""()=>{
      const gl=document.querySelector('#gameCanvas3d').getContext('webgl2')
      window.loss=gl.getExtension('WEBGL_lose_context')
      loss.loseContext()
    }""")
    page.wait_for_selector("body.playing:not(.stage-3d)")
    page.wait_for_timeout(1000)
    check("fallback", "1")
    tick = page.evaluate("sim.tick")
    page.evaluate("loss.restoreContext()")
    page.wait_for_selector("body.playing.stage-3d")
    page.wait_for_timeout(1200)
    check("restored", "0")
    page.keyboard.up("Space")
    page.touchscreen.tap(70, 426)
    for _ in range(60):
        if page.evaluate("sim.player.x < 275"):
            break
        page.wait_for_timeout(120)
    assert page.evaluate("sim.player.x < 275 && sim.tick > " + str(tick))
    check("steered", "0")
    page.locator("#hud-pause").tap()
    page.wait_for_selector("#pauseMenu[open]")
    assert "3D WebGL" in page.locator("#flight-rate").inner_text()
    check("3d-pause", "0")
    assert not errors, errors
    print("WebGL 2 loss, Canvas, restoration, steering and pause passed", flush=True)
    page.close()


def mission(browser):
    page=browser.new_page(viewport={"width":1152,"height":680})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(120000)
    page.add_init_script("""window.routeLog=[]
    addEventListener('abyss-route',e=>routeLog.push(e.detail.reason))
    navigator.getGamepads=()=>{
     const g=window.__k9?.state
     if(!g)return []
     const r=g.phase==='return',p=g.player,t=r?(g.shard||g.pad):g.enemies[0]||p
     const x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z),m=d>(r?1:3)?1/d:0
     return [{axes:[x*m,z*m],buttons:[1,0,1,1].map(pressed=>({pressed}))}]
    }""")
    page.goto(origin+'/?backend=webgl')
    page.locator('#spin-button').click()
    page.locator('#startButton').click()
    page.wait_for_selector('body.playing')
    assert page.evaluate('sim.color')==('red' if args.stage==8 else 'orange')
    def snap(name):
        page.screenshot(path=args.out/(name+'.jpg'),quality=89)
    seen=set()
    for _ in range(1500):
        page.wait_for_timeout(125)
        phase,foe,age,pick,tick,stage,status,seq=page.evaluate("""()=>[sim.encounter.phase,sim.boss?.kind,sim.tick-sim.clear?.impact?.tick,sim.sheetPickup,sim.tick,sim.stage,sim.status,sim.clearSeq]""")
        assert stage==args.stage and status=='active',(phase,status,errors)
        name=phase
        if age is not None and 0<=age<121:
            name=('impact' if age<73 else 'drop')+str(seq)
            if age<32:continue
        if name not in seen:
            print(tick,name,foe,pick,flush=True)
            seen.add(name)
            snap(name)
        if phase=='choice' and age>130:break
    assert seq==2 and {'impact1','impact2','drop1','drop2'}.issubset(seen)
    page.wait_for_selector('body.approaching')
    page.wait_for_timeout(2400)
    snap('planet')
    cargo=page.evaluate('sim.loot')
    assert page.evaluate('sim.sheetPickup>0 && !sim.bossShard')
    page.wait_for_selector('iframe',state='attached')
    assert page.evaluate('routeLog')==['approach','land']
    def until(context,expression):
        for _ in range(480):
            if context.evaluate('()=>!!('+expression+')'):return
            page.wait_for_timeout(250)
        raise AssertionError((expression,errors))
    frame=page.frames[1]
    until(frame,"window.__k9?.mode==='play'")
    tick=page.evaluate('sim.tick')
    until(frame,"window.__k9?.state.phase==='return'")
    snap('keeper')
    until(frame,"window.__k9?.state.progress>10")
    snap('extraction')
    until(frame,"window.__k9?.mode==='result'")
    assert frame.evaluate("()=>__k9.state.phase==='extracted'&&__k9.state.shardTaken")
    assert tick==page.evaluate('sim.tick')
    assert frame.locator('#main').is_hidden()
    until(page,f"sim.stage==={args.stage+1} && sim.encounter.phase==='wave' && sim.enemies.length>0")
    assert page.evaluate('sim.loot')>=cargo
    snap('resume')
    print(f'stage {args.stage} to {args.stage+1}, two kills, one landing, space paused, Keeper shard and boarding',cargo,errors,flush=True)
    assert not errors

def returns(page,boundary,errors):
    page.add_init_script("""if(parent===window){
      window.counts=[];window.preps=0;
      window.addEventListener('message',e=>{
       if(e.data?.type==='k9-prepare')window.preps++
      })
      window.addEventListener('message',e=>{
       if(e.data?.type==='return-sample')counts.push([e.data.text,performance.now()])
      })
    }else{
      addEventListener('DOMContentLoaded',()=>{
       const label=document.querySelector('#countdown')
       new MutationObserver(()=>parent.postMessage({type:'return-sample',text:label.textContent},location.origin)).observe(label,{childList:true})
      })
    }""")
    page.goto(origin+'/?backend=webgl')
    page.locator('#open-settings').click()
    page.locator('[data-setting=suit]').select_option('warden')
    page.locator('#settingsSheet [data-close]').click()
    page.locator('#spin-button').click()
    page.locator('#startButton').click()
    page.wait_for_selector('body.playing.stage-3d')
    page.evaluate("window.glCanvas=document.querySelector('#gameCanvas3d')")
    def wait(target,condition,timeout=75):
        # The guest CSP blocks Playwright's eval-based wait_for_function.
        until=time.monotonic()+timeout
        while time.monotonic()<until:
            if target.evaluate(condition):return
            page.wait_for_timeout(80)
        raise AssertionError((condition,errors))
    def capture(name):
        page.screenshot(path=args.out/(name+'.jpg'),quality=91)
    def buffer():
        return page.evaluate("""()=>[glCanvas.width,glCanvas.height,glCanvas.offsetWidth,glCanvas.offsetHeight,
          document.querySelectorAll('#gameCanvas3d').length,document.body.classList.contains('stage-3d'),
          performance.memory?.usedJSHeapSize]""")
    for i in range(args.cycles):
        page.evaluate("counts=[]")
        boundary(i+1)
        page.wait_for_selector('iframe',state='attached')
        frame=page.frames[1]
        if not i:
            frame.locator('#turn').wait_for()
            capture('orientation')
        wait(frame,"window.__k9?.mode==='play'")
        assert frame.evaluate('__k9.identity.flightMesh&&__k9.identity.visible')
        assert frame.evaluate("[__k9.shipNumber,__k9.paint]")==[2,'orange']
        if not i:
            capture('ground')
        tick=page.evaluate('sim.tick')
        if not i:
            wait(frame,"__k9.state.progress>10",timeout=140)
            assert frame.evaluate('__k9.identity.visible && __k9.identity.flightMesh')
            capture('boarding')
        wait(frame,"__k9.mode==='result'||__k9.mode==='error'",timeout=140)
        assert frame.evaluate("__k9.state.phase==='extracted'&&__k9.state.shardTaken")
        assert frame.locator('#main').is_hidden()
        assert frame.locator('#tag').text_content().endswith('Kestrel IX')
        resources=frame.evaluate('__k9.resources')
        print('surface',i+1,resources,flush=True)
        assert resources['canvases']==1 and resources['geometries']>0
        wait(frame,"document.querySelector('#countdown').textContent.endsWith('4')")
        if not i:
            # Deliberate visibility edge, while the animation clock is still active.
            frame.evaluate("""Object.defineProperty(document,'hidden',{value:true,configurable:true});
               document.dispatchEvent(new Event('visibilitychange'))""")
            frozen=frame.locator('#countdown').text_content()
            capture('summary')
            page.wait_for_timeout(1400)
            assert frame.locator('#countdown').text_content()==frozen,page.evaluate('counts')
            frame.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        if i%2:
            page.set_viewport_size({'width':790,'height':390})
            page.wait_for_timeout(600)
            if i==1:capture('landscape')
            page.set_viewport_size({'width':390,'height':790})
        assert tick==page.evaluate('sim.tick')
        page.wait_for_selector('iframe',state='detached',timeout=9500)
        first=buffer()
        samples=page.evaluate('counts')
        assert [t for t,_ in samples if t.startswith('Resuming')]==['Resuming flight in T-minus '+str(n) for n in range(4,-1,-1)],samples
        elapsed=samples[-1][1]-samples[-5][1]
        assert 3870+(1300 if not i else 0)<=elapsed<9200,elapsed
        wait(page,f"sim.stage==={i+2}&&sim.encounter.phase==='wave'&&sim.enemies.length>0")
        assert page.evaluate("sim.loot===104 && glCanvas===document.querySelector('#gameCanvas3d')")
        assert page.evaluate('preps')==i+1 and len(page.frames)==1
        page.wait_for_timeout(4500)
        if i in (0,args.cycles-1):capture('orbit-'+str(i))
        later=buffer()
        print('visit',i+1,'elapsed',round(elapsed),'buffers',first,later,'errors',errors,flush=True)
        assert first[0:3]==[487,877,390] and first[4:6]==[1,True],first
        assert not errors and later[4:6]==[1,True] and later[0]>=390 and later[1]>=702
        page.evaluate("localStorage.setItem('k9.calm','1')")
    page.close()

def exercise(browser):
    print(browser.version, flush=True)
    page = browser.new_page(viewport={"width": 740, "height": 374} if args.webkit
                            else {"width": 390 if args.cycles else 412, "height": 790}, device_scale_factor=3 if args.cycles else 1,
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(75000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # The expedition driver only uses the controller input API.
    page.add_init_script("""navigator.getGamepads=()=>{
      const g=window.__k9?.state
      if(!g)return window.pressB?[{axes:[0,0],buttons:[{}, {pressed:true}]}]:[]
      const r=g.phase==='return',p=g.player,t=r?(g.shard||g.pad):g.enemies[0]||p
      const x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z),m=d>(r?1:3)?1/d:0
      return [{axes:[x*m,z*m],buttons:[1,0,1,1].map(pressed=>({pressed}))}]
    }""")

    def boundary(stage):
        # A real boss clears long after launch. Don't seed the route while
        # the launch reveal or a previous stage announcement is on screen.
        page.locator("#abyss-intro").wait_for(state="hidden")
        page.locator("#hud-banner").wait_for(state="hidden")
        page.evaluate("(stage)=>boundary(stage)", stage)
        page.wait_for_selector("body.approaching .planet-route")
        assert page.locator(".planet-route button:visible").count() == 1
        assert not page.locator(".planet-route select:visible").count()
        region=(stage-1)%3
        assert page.locator(".planet-route h2").text_content() == ("Kestrel IX","Rime III","Cinder VII")[region]
        assert ("Keeper core","Marshal seal","Pyre heart")[region] in page.locator(".planet-route small").text_content()
        assert page.locator(".planet-route strong").text_content() == "T−04"
        assert page.locator("#hud-stage-name").text_content() == f"Stage {stage} secured"

    def continued():
        assert page.locator(".kestrel-globe").count()
        for _ in range(40):
            if page.evaluate("sim.encounter.phase") == "wave":
                break
            page.wait_for_timeout(100)
        assert not page.locator(".kestrel-globe").count()
        assert page.evaluate("sim.encounter.phase") == "wave"
        assert not page.locator(".planet-route").is_visible()
        assert not page.locator("iframe").count()

    def start():
        page.goto(origin + "/?render=2d&backend=webgl")
        page.locator("#spin-button").click()
        page.locator("#startButton").click()
        page.wait_for_selector("body.playing")

    if args.cycles:
        returns(page,boundary,errors)
        return
    # An unavailable scene must not start a countdown or invite a broken landing.
    page.route('**/orbit/planet.html',lambda r:r.fulfill(status=404,body='Unavailable'))
    start()
    page.evaluate('boundary(1)')
    page.get_by_role('button',name='Landing offline · Continue').click()
    page.wait_for_timeout(700)
    assert page.evaluate("sim.stage===2 && sim.encounter.phase==='wave'")
    assert not page.locator('iframe').count()
    page.unroute('**/orbit/planet.html')
    start()
    boundary(1)
    page.wait_for_timeout(1100)
    page.locator("#hud-pause").tap()
    page.wait_for_selector("#pauseMenu[open]")
    assert not page.locator(".planet-route").is_visible()
    assert "Canvas" in page.locator("#flight-rate").inner_text()
    assert "FPS" in page.locator("#flight-rate").inner_text()
    page.screenshot(path=args.out / "flight-pause.jpg", quality=90)
    page.wait_for_timeout(6100)
    assert not page.locator("iframe").count()
    page.locator("[data-pause=resume]").tap()
    page.wait_for_selector("body.approaching")
    page.locator(".planet-route button").tap()
    continued()
    boundary(2)
    page.keyboard.press("c")
    continued()
    boundary(3)
    page.evaluate("window.pressB=true")
    page.wait_for_selector("body.approaching", state="detached")
    page.evaluate("window.pressB=false")
    continued()
    boundary(4)
    page.wait_for_selector("#extractButton:enabled")
    page.keyboard.down("e")
    page.wait_for_timeout(1200)
    page.keyboard.up("e")
    assert page.evaluate("!!sim.extract") and not page.locator("iframe").count()
    assert not page.locator(".planet-route").is_visible()
    print("Touch, keyboard and gamepad cancels, pause and extraction passed", flush=True)

    page.goto(origin + "/?render=2d&backend=webgl")
    page.locator("#open-settings").click()
    page.locator("[data-setting=suit]").select_option("warden")
    page.locator("#settingsSheet [data-close]").click()
    page.locator("#spin-button").click()
    page.locator("#startButton").click()
    page.wait_for_selector("body.playing")
    page.evaluate("""()=>{
     window.appeared=null;window.descent=null;window.labels=[];
     new MutationObserver(()=>{
       if(document.body.classList.contains('approaching')){
        if(!appeared)appeared=performance.now()
        const label=document.querySelector('.planet-route strong').textContent
        if(label!==labels.at(-1))labels.push(label)
       }
       if(document.querySelector('iframe')&&!descent)descent=performance.now()
     }).observe(document.body,{attributes:true,childList:true,subtree:true})
    }""")
    boundary(1)
    page.screenshot(path=args.out / "approach.jpg", quality=94)
    page.wait_for_selector("iframe", state="attached")
    delay, labels = page.evaluate("()=>[descent-appeared,labels]")
    print("Descent after", round(delay), "ms", labels, flush=True)
    assert 3950 <= delay < 5350
    assert labels == ["T−0" + str(i) for i in range(4, 0, -1)]
    frame = page.frame_locator("iframe")
    frame.locator("#letter").wait_for()
    frame.locator("#ui").wait_for()
    assert "155" in frame.locator("#vital").inner_text()
    page.screenshot(path=args.out / "ground.jpg", quality=94)
    page.wait_for_timeout(1900)
    frame.locator("#pause").tap()
    frame.get_by_text("Expedition paused").wait_for()
    assert "WebGL2" in frame.locator("#surface-rate").inner_text()
    assert "FPS" in frame.locator("#surface-rate").inner_text()
    page.screenshot(path=args.out / "surface-pause.jpg", quality=90)
    frame.locator("#main").tap()
    frame.locator("#ui").wait_for()
    for _ in range(460):
        page.wait_for_timeout(270)
        mode, phase = page.frames[1].evaluate("()=>[__k9.mode,__k9.state.phase]")
        if mode in ("error", "result"):
            break
    assert (mode, phase) == ("result", "extracted"), (mode, phase, errors)
    assert frame.locator("#main").is_hidden()
    page.wait_for_selector("iframe", state="detached")
    page.wait_for_timeout(6800)
    assert not page.locator("iframe").count()
    assert not page.locator("body.approaching").count()
    assert page.evaluate("()=>[sim.loot,sim.stage]") == [104, 2]
    assert not errors, errors
    print("Orbit restored once with 104 shards, stage 2", flush=True)


with TemporaryDirectory() as name:
    work = Path(name)
    build(work)
    server = subprocess.Popen(["node", "server.js"], cwd=work, env=dict(os.environ, PORT=str(port)))
    try:
        for _ in range(80):
            if server.poll() is not None:
                raise RuntimeError("Guest service failed to start")
            try:
                with urlopen(origin + "/healthz", timeout=.5) as response:
                    break
            except OSError:
                time.sleep(.15)
        with sync_playwright() as pw:
            driver = pw.webkit if args.webkit else pw.chromium
            executable = os.getenv("WEBKIT_BIN" if args.webkit else "CHROMIUM_BIN")
            flags = [] if args.webkit else ["--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                                            "--disable-accelerated-2d-canvas"]
            instance = driver.launch(executable_path=executable, args=flags)
            if args.mission:
                mission(instance)
            elif args.recovery:
                recovery(instance)
            else:
                exercise(instance)
            instance.close()
    finally:
        server.terminate()
        server.wait(timeout=10)
