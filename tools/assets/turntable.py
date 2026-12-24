"""Browser half of the turntable sheet. Run through turntable.mjs, which supplies the numbers:

    python turntable.py <model.glb> <out.jpg> <sheet.json> <three dir>

Opens turntable.html in headless Chromium and answers every request from disk
(no server, no network), then saves the sheet canvas as a JPEG.
"""
import json
import mimetypes
import os
import sys

from playwright.sync_api import sync_playwright

ORIGIN = "http://turntable.local"
HERE = os.path.dirname(os.path.abspath(__file__))
TYPES = {".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm",
         ".html": "text/html", ".glb": "model/gltf-binary", ".json": "application/json"}


def main(model, out, sheet_file, three):
    with open(sheet_file, encoding="utf-8") as handle:
        sheet = json.load(handle)
    three = os.path.abspath(three)

    def serve(route):
        url = route.request.url.split("?")[0]
        if not url.startswith(ORIGIN + "/"):
            return route.abort()
        path = url[len(ORIGIN):]
        if path == "/":
            target = os.path.join(HERE, "turntable.html")
        elif path == "/model.glb":
            target = model
        elif path.startswith("/three/"):
            target = os.path.abspath(os.path.join(three, *path[len("/three/"):].split("/")))
            if os.path.commonpath([three, target]) != three:
                return route.abort()
        else:
            return route.fulfill(status=404, body="")
        if not os.path.isfile(target):
            return route.fulfill(status=404, body="")
        kind = TYPES.get(os.path.splitext(target)[1].lower()) or mimetypes.guess_type(target)[0] or "application/octet-stream"
        with open(target, "rb") as handle:
            route.fulfill(status=200, body=handle.read(), headers={"content-type": kind, "access-control-allow-origin": "*"})

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        try:
            page = browser.new_page(viewport={"width": sheet["cell"] * 4, "height": sheet["cell"] * 2 + 400})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
            page.route("**/*", serve)
            page.add_init_script("window.SHEET = " + json.dumps(sheet))
            page.goto(ORIGIN + "/")
            try:
                page.wait_for_function("window.RESULT !== undefined", timeout=120000)
            except Exception:
                raise SystemExit("turntable: the page did not finish: " + " | ".join(errors[-5:]))
            result = page.evaluate("window.RESULT")
            if not result["ok"]:
                raise SystemExit("turntable: " + result["error"])
            page.locator("#sheet").screenshot(path=out, type="jpeg", quality=90)
            print(json.dumps(result))
        finally:
            browser.close()


if __name__ == "__main__":
    if len(sys.argv) != 5:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
