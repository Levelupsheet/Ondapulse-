"""Use synthetic FPS samples to validate Auto decisions in a temporary client."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,tempfile
hook="""
window.qualityReport=(fps,n)=>{
  for(let i=0;i<n;i++)tune(fps)
  render(1)
  return [config.quality,resolution,renderer.shadowMap.enabled,renderer.getContext().getError()]
}
"""
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for mobile in [False,True]:
        path='sheety-nexus-mobile.html' if mobile else 'sheety-nexus.html'
        page=Path(tmp)/path
        page.write_text(Path(path).read_text().replace('window.onresize = resize',hook+'window.onresize = resize').replace('requestAnimationFrame(animate)','void 0'))
        p=b.new_page(viewport={'width':844,'height':390},has_touch=mobile,is_mobile=mobile)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:130]) if m.type=='error' else None)
        p.goto(page.as_uri())
        p.locator('.primary').click()
        base=1 if mobile else 2
        assert p.evaluate('qualityReport(60,0)')==[base,1,not mobile,0]
        assert p.evaluate('qualityReport(60,5)')==[base+1,1,True,0]
        assert p.evaluate('qualityReport(60,6)')==[base+1,1,True,0]
        assert p.evaluate('qualityReport(20,2)')==[base+1,.85,False,0]
        assert p.evaluate('qualityReport(20,2)')==[base,1,not mobile,0]
        assert p.evaluate('qualityReport(20,18)')==[0,.6,False,0]
        assert not errors,errors
        print(path,'Auto tier increase, pixel scaling, shadow fallback and Low floor passed.')
        p.close()
    b.close()
