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
parser.add_argument("--webkit", action="store_true")
parser.add_argument("--recovery", action="store_true", help="Run the WebGL 2 context-loss case only")
args = parser.parse_args()
source = args.flight.resolve()
args.out.mkdir(parents=True, exist_ok=True)
orbit = Path(__file__).resolve().parents[1] / "dist-test"
origin = "http://127.0.0.1:4195"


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
    module.write_text(module.read_text().replace(needle, fixture + needle))
    env = dict(os.environ, VITE_ABYSS_PLANET="1", VITE_ABYSS_ENCOUNTERS="1",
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


def exercise(browser):
    print(browser.version, flush=True)
    page = browser.new_page(viewport={"width": 740, "height": 374} if args.webkit
                            else {"width": 412, "height": 790},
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
        assert page.locator(".planet-route strong").text_content() == "T−06"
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
    assert 5950 <= delay < 7500
    assert labels == ["T−0" + str(i) for i in range(6, 0, -1)]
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
    frame.locator("#main").tap()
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
    server = subprocess.Popen(["node", "server.js"], cwd=work, env=dict(os.environ, PORT="4195"))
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
            if args.recovery:
                recovery(instance)
            else:
                exercise(instance)
            instance.close()
    finally:
        server.terminate()
        server.wait(timeout=10)
