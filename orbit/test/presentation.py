"""Run against the integrated guest build on loopback. Needs Playwright Chromium.

Start SheeT with PORT=8082 and node server.js, then run
python test/presentation.py 8082 <output directory> from orbit.
No seeded game state, test bundle, server profile or external identity needed.
"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright


def check_dispatch(browser, origin, output, width, height, touch):
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=touch, has_touch=touch)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(origin)
    page.locator("#spin-button").click()
    launch = page.locator("#startButton")
    launch.wait_for()
    # Allow the ship selection animation to settle before measuring.
    page.wait_for_timeout(850)
    bounds = page.locator("#holo-bay").bounding_box()
    action = launch.bounding_box()
    assert action["y"] + action["height"] <= height, action
    if touch:
        assert bounds["y"] + bounds["height"] <= action["y"], bounds
    else:
        assert bounds["width"] >= width * .4, bounds
        assert bounds["x"] + bounds["width"] <= action["x"], (bounds, action)
    assert page.locator("#startScreen").evaluate("e=>e.scrollWidth<=e.clientWidth")
    page.screenshot(path=output / f"dispatch-{width}.jpg", quality=88)
    launch.click()
    page.locator("body.playing").wait_for()
    page.locator("#startScreen").wait_for(state="hidden")
    assert not errors, errors
    page.close()


def check_recovery(browser, origin, output):
    page = browser.new_page(viewport={"width": 3440, "height": 1440})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(origin + "/orbit/planet.html?backend=webgl")
    page.locator("#main").click()
    page.get_by_text("Signal lost", exact=True).wait_for(timeout=90000)
    panel = page.locator("#panel.lost")
    for w, h in [(3440, 1440), (1366, 768), (390, 800), (844, 390)]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(250)
        bounds = panel.bounding_box()
        if w > h:
            assert bounds["x"] > w * .45, bounds
        else:
            assert bounds["y"] + bounds["height"] < h * .5, bounds
        # Review the pilot silhouette in the captured pixels separately.
        page.screenshot(path=output / f"recovery-{w}.jpg", quality=88)
    panel.locator("#main").click()
    page.locator("#ui").wait_for(state="visible")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    origin = f"http://127.0.0.1:{int(sys.argv[1])}"
    output = Path(sys.argv[2])
    output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium", args=["--enable-gpu"])
        for size in [(1100, 680, False), (1366, 768, False), (2560, 1440, False), (390, 800, True)]:
            check_dispatch(browser, origin, output, *size)
            print("Launch passed", size, flush=True)
        check_recovery(browser, origin, output)
        print("Recovery and retry passed", flush=True)
        browser.close()
