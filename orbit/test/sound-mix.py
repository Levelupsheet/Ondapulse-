"""Render real flight cues into memory in Chromium. No speakers or network needed.

Run from the web checkout with the sibling flight checkout as the argument.
Audio is served from the checkout using an intercepted test origin. An offline
context drives the same node graph, settings and decoder as the game.
"""
from pathlib import Path
import json
import os
import sys
from playwright.sync_api import sync_playwright

flight = Path(sys.argv[1]).resolve()
origin = "http://127.0.0.1:4197"
def serve(route):
    key=route.request.url.removeprefix(origin)
    if key=="/":
        return route.fulfill(body="<!doctype html><title>Audio checks</title>",content_type="text/html")
    if key in ("/src/settings.js","/src/audio.js"):
        return route.fulfill(path=flight/key[1:],content_type="text/javascript")
    if key in [f"/Sounds/sfx_{name}.mp4" for name in ("laser1","shieldDown","shieldUp","lose")]:
        return route.fulfill(path=flight/"public"/key[1:],content_type="audio/mp4")
    return route.abort()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
    for name in ["warning","impact","beam","pickup","lift","fire","muted"]:
        page=browser.new_page()
        page.route("**/*",serve)
        page.goto(origin)
        data=page.evaluate("""async name=>{
          const jobs=[],ctx=new OfflineAudioContext(2,3*44100,44100)
          const fetchMedia=window.fetch
          window.fetch=(...args)=>{
            const request=fetchMedia(...args)
            jobs.push(request)
            return request
          }
          let decoded=0,seed=1225
          Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
          window.AudioContext=class{
            constructor(){
              return new Proxy(ctx,{get(c,k){
                if(k==='state')return 'running'
                if(k==='decodeAudioData')return async bytes=>{
                  const buffer=await ctx.decodeAudioData(bytes)
                  decoded++
                  return buffer
                }
                const v=c[k]
                return typeof v==='function'?v.bind(c):v
              }})
            }
          }
          const a=await import('/src/audio.js')
          const {updateSettings}=await import('/src/settings.js')
          a.prepareSoundEffects()
          a.prepareSoundEffects()
          await Promise.all(jobs)
          for(let i=0;i<200&&decoded!==4;i++)await new Promise(r=>setTimeout(r,10))
          if(decoded!==4)throw new Error('browser did not decode four effects')
          if(name==='warning')a.playBossWarning()
          if(name==='impact'){a.playKill(true);a.playShard();a.playExtractDone()}
          if(name==='beam'){a.startHum(1.5);a.playShieldDown()}
          if(name==='pickup'){a.playPickup('nova');a.playNova();a.playShard()}
          if(name==='lift'){a.playExtractCharge();a.playShard()}
          if(name==='fire'){for(let i=0;i<32;i++)a.playLaser();a.playKill(false)}
          if(name==='muted'){a.playBossWarning();a.startHum();updateSettings({sound:false});a.playLaser()}
          const render=await ctx.startRendering()
          let peak=0,squares=0,over=0
          for(const v of render.getChannelData(0)){
            peak=Math.max(peak,Math.abs(v))
            squares+=v*v
            if(Math.abs(v)>=1)over++
          }
          return {name,requests:jobs.length,decoded,peak,rms:Math.sqrt(squares/render.length),over}
        }""",name)
        print(json.dumps(data),flush=True)
        assert data["requests"]==4 and data["decoded"]==4 and data["over"]==0
        assert data["peak"]==0 if name=="muted" else data["rms"]>0.001
        page.close()
    browser.close()
