"""Check a built orbital entry on loopback without a user account or a real server.
Use vite build --mode test --outDir dist-test first. Pass --gpu for WebGPU.
"""
import argparse
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser()
args.add_argument("--out", type=Path, default=Path("/tmp/entry"))
args.add_argument("--gpu", action="store_true")
args.add_argument("--software", action="store_true")
config = args.parse_args()
config.out.mkdir(exist_ok=True, parents=True)
root = Path(__file__).resolve().parents[1] / 'dist-test'
assert (root / 'planet.html').exists()


class Host(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=root, **kw)

    def do_GET(self):
        if not self.path.startswith('/orbit/'):
            self.send_error(404)
            return
        self.path = self.path[len('/orbit'):]
        super().do_GET()

    def log_message(self, *args):
        pass


def play(browser, hull, width, height, scenario):
    mobile = width < 900
    page = browser.new_page(viewport=dict(width=width, height=height),
                            is_mobile=mobile, has_touch=mobile,
                            reduced_motion='reduce' if scenario == 'reduce' else 'no-preference')
    page.set_default_timeout(65000)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    page.on('console', lambda e: errors.append(e.text[:300]) if e.type == 'error' and
            'Failed to load resource' not in e.text else None)
    if scenario == 'missing':
        page.route('**/planet-kestrel-*.webp', lambda route: route.abort())
    page.add_init_script("""window.samples = []
        requestAnimationFrame(function sample(now) {
          if (window.__k9?.mode === 'film') samples.push([now,__k9.cinema])
          requestAnimationFrame(sample)
        })""")
    backend = 'webgpu' if config.gpu else 'webgl'
    page.goto(f'http://127.0.0.1:{server.server_port}/orbit/planet.html?hull={hull}&backend={backend}')
    page.locator('#main').click()
    if scenario in ('normal', 'skip'):
        page.wait_for_function("__k9.mode==='film' && __k9.cinema>0")
        page.screenshot(path=config.out / (scenario + '-orbit.jpg'), quality=94)
        if scenario == 'skip':
            page.locator('#skip').click()
        else:
            page.wait_for_function("__k9.cinema>.67")
            page.screenshot(path=config.out / 'surface.jpg', quality=94)
    page.wait_for_function("__k9.mode==='play'")
    assert page.locator('#ui').is_visible() and page.locator('#letter').is_hidden()
    actual = page.locator('canvas').get_attribute('data-backend')
    assert actual == ('WebGPU' if config.gpu else 'WebGL2'), actual
    assert any('planet-kestrel-' in u for u in requests) == (scenario != 'reduce')
    samples = page.evaluate('samples')
    if scenario in ('reduce', 'missing'):
        assert len(samples) <= 1, samples
    if scenario == 'normal':
        assert any(.48 < k < .96 for _, k in samples)
        assert all(a[1] <= b[1] for a, b in zip(samples, samples[1:]))
    assert not errors, errors
    print(scenario, actual, width, height, 'callbacks', len(samples),
          'elapsed ms', round(samples[-1][0]-samples[0][0]) if samples else 0, flush=True)
    page.close()


with ThreadingHTTPServer(('127.0.0.1', 0), Host) as server, sync_playwright() as driver:
    Thread(target=server.serve_forever, daemon=True).start()
    flags = []
    if config.software:
        flags += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-gl=angle']
        if config.gpu:
            flags += ['--enable-unsafe-webgpu', '--enable-features=Vulkan',
                      '--disable-vulkan-surface', '--use-vulkan=swiftshader']
    browser = driver.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'), args=flags)
    try:
        play(browser, 3, 960, 540, 'normal')
        play(browser, 2, 390, 844, 'skip')
        play(browser, 1, 740, 360, 'reduce')
        play(browser, 2, 390, 844, 'missing')
    finally:
        browser.close()
        server.shutdown()
