"""Exercise the distribution under portal CSP with four synthetic users on loopback."""
import asyncio, base64, hashlib, re, json, os
from pathlib import Path
from playwright.async_api import async_playwright
from websockets.asyncio.client import connect

origin = 'https://www.sheethole.net'
html = Path('sheety-nexus.html').read_text()

def hashes(tag):
    bodies = re.findall('<'+tag+'>(.*?)</'+tag+'>', html, re.S)
    return ' '.join("'sha256-"+base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()+"'" for code in bodies)

policy = (f"default-src 'none'; img-src data:; script-src {hashes('script')}; style-src {hashes('style')}; "
          "connect-src https://onda.sheethole.net wss://onda.sheethole.net; frame-ancestors 'none'; "
          "base-uri 'none'; form-action 'none'")

async def test():
    proc = await asyncio.create_subprocess_exec('node','local-room.mjs',stdout=asyncio.subprocess.PIPE)
    port = int(await proc.stdout.readline())
    errors, slots, latest, connections = [], set(), {}, []
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),
                args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling'])

            async def client(i):
                p = await b.new_page(viewport={'width':820,'height':480})
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.on('console',lambda e:errors.append(e.text[:170]) if e.type=='error' else None)

                async def route(r):
                    if r.request.url == origin+'/nexus':
                        await r.fulfill(body=html,content_type='text/html',headers={'Content-Security-Policy':policy})
                    elif r.request.url.endswith('/me'):
                        await r.fulfill(json={'name':f'Pilot {i}','xp':0,'history':[],'mastery':[]},
                            headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true'})
                    else:
                        await r.abort()

                async def relay(ws,sock):
                    async for raw in sock:
                        event = json.loads(raw)
                        if event.get('start'):
                            slots.add(event['me'])
                        if event.get('state'):
                            latest[i] = event['state']['time']
                        ws.send(raw)

                async def tunnel(ws):
                    sock = await connect(f'ws://127.0.0.1:{port}/nexus-api/live',origin=origin,proxy=None)
                    connections.append(sock)
                    ws.on_message(lambda data:asyncio.create_task(sock.send(data)))
                    asyncio.create_task(relay(ws,sock))

                await p.route('**/*',route)
                await p.route_web_socket('**/nexus-api/live',tunnel)
                await p.add_init_script("localStorage.setItem('nexus1cfg',JSON.stringify({quality:0}))")
                await p.goto(origin+'/nexus',timeout=90000)
                await p.locator('.roster button').nth(i).click(timeout=60000)
                await p.locator('.intro select').first.select_option('3')
                await p.wait_for_selector('nav button:text("Pilot")')
                return p

            pages = [await client(i) for i in range(4)]

            async def join(p):
                await p.locator('.primary').evaluate('el=>el.click()')
                accept = p.get_by_text('Accept',exact=True)
                await accept.wait_for()
                await accept.evaluate('el=>el.click()')
                await p.wait_for_selector('#hud')
                await p.keyboard.press('q')
                await p.locator('#strip').get_by_text('LV',exact=False).first.wait_for()

            await asyncio.gather(*(join(p) for p in pages))
            await asyncio.sleep(2)
            print('Browser slots, last game times and errors',slots,latest,errors,flush=True)
            assert slots == set(range(4)) and len(latest)==4 and min(latest.values())>1 and not errors
            for sock in connections:
                await sock.close()
            await b.close()
    finally:
        proc.terminate()
        await proc.wait()

asyncio.run(test())
