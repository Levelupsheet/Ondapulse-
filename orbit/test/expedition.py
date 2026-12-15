"""Run after vite build --mode test. Serve dist as /orbit on a local HTTP origin.
CHROMIUM_BIN is optional. Duration is active combat time, excluding films and reports.
The automated controller uses only the input API. It never writes gameplay state.
"""
from pathlib import Path
import os, json, time, argparse
from playwright.sync_api import sync_playwright
args=argparse.ArgumentParser()
args.add_argument('--url',default='http://127.0.0.1:8044/orbit/planet.html?backend=webgl')
args.add_argument('--seconds',type=int,default=0)
args.add_argument('--cycles',type=int,default=10)
args.add_argument('--out',type=Path,default=Path('/tmp/kestrel'))
args.add_argument('--desktop',action='store_true')
args.add_argument('--software',action='store_true')
args.add_argument('--webgpu',action='store_true',help='Require WebGPU. With --software use the Vulkan SwiftShader adapter on a loopback test host.')
args.add_argument('--high',action='store_true')
args=args.parse_args()
if args.webgpu:
    args.url=args.url.replace('backend=webgl','backend=webgpu')
args.out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    flags=['--enable-precise-memory-info']
    if args.software:
        flags+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']
        if args.webgpu:
            flags+=['--enable-unsafe-webgpu','--enable-features=Vulkan','--disable-vulkan-surface','--use-vulkan=swiftshader']
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=flags)
    p=b.new_page(viewport={'width':980,'height':600} if args.desktop else {'width':740,'height':360},
        is_mobile=not args.desktop,has_touch=not args.desktop)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:180]))
    p.add_init_script("""navigator.getGamepads=()=>{
     const g=window.__k9?.state;if(!g)return []
     let r=g.phase==='return',p=g.player,t=r?(g.shard||g.pad):g.enemies[0]||p
     let x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z),m=d>(r?1:3)?1/d:0
     return [{axes:[x*m,z*m],buttons:[1,0,1,1].map(pressed=>({pressed}))}]
    }
    let samples=[],last=0,total=0,draws=0,peak=0,units=0,slow=0
    for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
     const proto=WebGL2RenderingContext.prototype,f=proto[name]
     proto[name]=function(...a){draws++;return f.apply(this,a)}
    }
    new PerformanceObserver(entries=>{slow+=entries.getEntries().length}).observe({type:'longtask'})
    requestAnimationFrame(function count(t){
     const v=window.__k9
     if(v?.mode==='play'){
      if(last){samples.push(t-last);total+=t-last}
      last=t;peak=Math.max(peak,draws,v.draws||0);units=Math.max(units,v.state.enemies.length)
     }else last=0
     draws=0;requestAnimationFrame(count)
    })
    window.measure=()=>{
     const a=samples.slice().sort((a,b)=>a-b),q=x=>a[Math.floor(x*a.length)]
     return {active:total/1000,frames:a.length,ms:[q(.5),q(.95),q(.99)],fps:a.length*1000/total,low1:1000/(a.slice(-Math.ceil(.01*a.length)).reduce((x,y)=>x+y,0)/Math.ceil(.01*a.length)),peakDraw:peak,
      enemies:units,longTasks:slow,heap:performance.memory?.usedJSHeapSize,renderer:document.querySelector('canvas').dataset.backend,resources:__k9.resources}
    }""")
    p.on('console',lambda e:errors.append(e.text[:200]) if e.type=='error' or 'used in submit' in e.text else None)
    if args.high:
        p.add_init_script("localStorage.setItem('k9.tier','2')")
    p.goto(args.url)
    p.wait_for_function('window.__k9!==undefined')
    i=0
    total=0
    while total<args.seconds or i<args.cycles:
        i+=1
        p.locator('#main').click()
        seen=set()
        for _ in range(500):
            p.wait_for_timeout(350)
            mode,phase,wave,boss,film,out=p.evaluate("""()=>{
             const {state:g,mode,cinema,outbound}=__k9
             return [mode,g.phase,g.wave,g.enemies.find(o=>o.type==='keeper')?.phase,cinema,outbound]
            }""")
            if mode in ('error','result'):
                break
            if i==1:
                label=(('liftoff' if out else 'entry' if film<.5 else 'approach') if mode=='film' else
                    'keeper'+str(boss) if boss else 'zone'+str(wave) if phase=='active' else phase)
                if phase=='return' and mode=='play':
                    age=p.evaluate('()=>__k9.state.tick-__k9.state.defeat.tick')
                    label='final' if age<38 else 'shard' if age<60 else 'inbound' if age<96 else 'board'
                if label not in seen and (mode=='play' or mode=='film' and .18<film<.82):
                    seen.add(label)
                    p.screenshot(path=args.out/(label+'.jpg'),quality=88)
            elif mode=='film' and args.seconds:
                p.locator('#skip').evaluate('(e)=>e.click()')
        metrics=p.evaluate('measure()')
        print(json.dumps(dict(cycle=i,phase=phase,mode=mode,metrics=metrics,errors=errors)),flush=True)
        total=metrics['active']
        if args.webgpu:
            assert metrics['renderer']=='WebGPU'
        assert mode=='result' and phase=='extracted' and not errors
        if i==1:
            p.screenshot(path=args.out/'receipt.jpg',quality=88)
    b.close()
