"""Measure first-use WebGL program waits on the seeded loopback pacing build.

QA_PROBE=1 in flight-pacing.sh runs two launches in a single browser. Keep
this separate from clean throughput samples. The wrappers add overhead.
"""
import json
import os
from playwright.sync_api import sync_playwright
from pacing import flags

instrument = """
window.links = [];
const gl = WebGL2RenderingContext.prototype;
const ids = new WeakMap();
let next = 0;
for (const call of ['getProgramParameter','linkProgram','getActiveUniform','getActiveAttrib']) {
  const original = gl[call];
  gl[call] = function(...args) {
    const handle = args[0];
    if (!ids.has(handle)) ids.set(handle, ++next);
    const t = performance.now();
    const result = original.apply(this,args);
    const ms = performance.now() - t;
    if (ms > 1) {
      links.push({tick:window.sim?.tick ?? null,at:Math.round(t),
        call,id:ids.get(handle),ms:Math.round(ms*10)/10});
    }
    return result;
  };
}
"""
with sync_playwright() as pw:
    software = os.getenv('QA_SOFTWARE') == '1'
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),
        args=flags+['--disable-accelerated-2d-canvas'] if software else [])
    for launch in range(2):
        page = browser.new_page(viewport={'width':1366, 'height':768})
        errors = []
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script(instrument)
        page.goto('http://127.0.0.1:4173/?render=auto')
        page.locator('#spin-button').click()
        page.locator('#startButton').click()
        page.wait_for_selector('body.playing.stage-3d')
        page.locator('#abyss-intro').wait_for(state='hidden')
        page.keyboard.down('Space')
        page.wait_for_timeout(15000)
        report = page.evaluate("""()=>({
            state:snap(), gl:document.body.classList.contains('stage-3d'),
            waits:links.filter(e=>e.ms>10 || e.tick>80)
        })""")
        print(json.dumps(dict(launch=launch+1,browser=browser.version,**report)),flush=True)
        assert not errors and report['gl'] and report['state'][-1]=='active',errors
        page.close()
    browser.close()
