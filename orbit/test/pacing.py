"""Playwright frame pacing for local QA. No use of production accounts or server routes."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,time
flags=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--enable-precise-memory-info','--use-gl=angle','--disable-backgrounding-occluded-windows']
def stats(p):
 return p.evaluate('''()=>{const a=F.slice(1).map((t,i)=>t-F[i]).sort((a,b)=>a-b),q=v=>a[Math.floor(a.length*v)]||0;return {frames:a.length,ms:[q(.5),q(.95),q(.99)],fps:1000*a.length/(F.at(-1)-F[0]),low1:1000/(a.slice(-Math.ceil(.01*a.length)).reduce((x,y)=>x+y,0)/Math.ceil(.01*a.length)),draw:D.reduce((x,y)=>Math.max(x,y),0),long:L.length,maxLong:Math.max(0,...L),memory:performance.memory.usedJSHeapSize,bytes:performance.getEntriesByType("resource").reduce((s,e)=>s+e.transferSize,0),state:window.snap?.(),metrics:window.metrics}}''')
def init(p):
 p.on("pageerror",lambda e:print('ERROR',str(e)[:240],flush=True))
 p.add_init_script('''window.F=[];window.L=[];window.D=[];window.dc=0;new PerformanceObserver(l=>L.push(...l.getEntries().map(e=>e.duration))).observe({type:'longtask'});for(let method of ['drawArrays','drawElements','drawElementsInstanced','drawArraysInstanced']){const gl=WebGL2RenderingContext.prototype,fn=gl[method];gl[method]=function(...args){dc++;return fn.apply(this,args)}}requestAnimationFrame(function measure(t){F.push(t);D.push(dc);dc=0;requestAnimationFrame(measure)})''')
