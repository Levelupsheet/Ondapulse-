"""Optional isolated Chromium trace. Run beside the loopback guest server only.

Collect timings and adapter metadata, never URLs, screenshots, arguments or
profile contents. The profiling overhead makes this a diagnostic separate from
flight-pacing.py. Durations from different threads overlap. Do not sum them.
"""
import json
from collections import defaultdict
from pacing import Path,flags,init,os,stats,sync_playwright

out=Path(os.getenv('QA_OUT','/tmp/abyss-flight-trace'))
out.mkdir(exist_ok=True,parents=True)
software=os.getenv('QA_SOFTWARE')=='1'
port=int(os.getenv('QA_FLIGHT_PORT','4173'))
duration=int(os.getenv('QA_TRACE_MS','11000'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),
        args=flags+['--disable-accelerated-2d-canvas'] if software else [])
    page=browser.new_page(viewport={'width':1366,'height':768})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    init(page)
    page.goto(f'http://127.0.0.1:{port}/?render=auto')
    page.locator('#spin-button').click()
    page.locator('#startButton').click()
    page.wait_for_selector('body.playing.stage-3d')
    page.locator('#abyss-intro').wait_for(state='hidden')
    page.keyboard.down('Space')
    page.wait_for_timeout(3500)
    adapter=page.evaluate("""()=>{
      const canvas=document.querySelector('#gameCanvas3d'),gl=canvas.getContext('webgl2')||canvas.getContext('webgl')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      return {name:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),
        gl:gl.getParameter(gl.VERSION),timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
        drawingBuffer:[canvas.width,canvas.height],dpr:devicePixelRatio,viewport:[innerWidth,innerHeight]}
    }""")
    cdp=page.context.new_cdp_session(page)
    events=defaultdict(list)
    completed=[]
    def collect(batch):
        for event in batch['value']:
            if event.get('ph')=='X' and event.get('dur',0)>0:
                events[event['name']].append(round(event['dur']/1000,3))
    cdp.on('Tracing.dataCollected',collect)
    cdp.on('Tracing.tracingComplete',lambda data:completed.append(True))
    cdp.send('Tracing.start',{'categories':'devtools.timeline,cc,viz,gpu,blink,renderer.scheduler,v8',
        'options':'record-until-full','transferMode':'ReportEvents'})
    page.evaluate('F=[];D=[];L=[]')
    page.wait_for_timeout(duration)
    frames=stats(page)
    cdp.send('Tracing.end')
    for _ in range(1200):
        if completed:break
        page.wait_for_timeout(50)
    assert completed, 'Chromium trace delivery timed out'
    assert not errors and frames['frames']>0 and events,(errors,frames,len(events))
    rows={}
    for key,values in events.items():
        values.sort()
        def q(f):
            return values[int(f*len(values))]
        rows[key]=[len(values),q(.5),q(.95),q(.99),values[-1]]
    report={'browser':browser.version,'softwareFlag':software,'adapter':adapter,
            'sampleMs':duration,'frames':frames,'columns':['count','p50','p95','p99','maxMs'],'durations':rows}
    (out/'trace-summary.json').write_text(json.dumps(report,indent=2))
    print(adapter,frames)
    for key in sorted(rows,key=lambda k:rows[k][-1],reverse=True)[:14]:
        print(key,rows[key])
    browser.close()
