"""Run from an installed Orbit checkout. Vite bundles a disposable geometry test."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
import os,json,subprocess
root=Path(__file__).resolve().parents[1]
with TemporaryDirectory() as directory, sync_playwright() as pw:
    build="""import {build} from 'vite'
    await build({configFile:false,logLevel:'error',build:{outDir:process.argv[1],minify:false,
      lib:{entry:'test/sightlines.js',name:'qa',formats:['iife'],fileName:()=> 'test.js'},
      rollupOptions:{output:{inlineDynamicImports:true}}}})"""
    subprocess.run(['node','--input-type=module','-e',build,directory],cwd=root,check=True)
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
    p=browser.new_page()
    p.add_script_tag(path=Path(directory)/'test.js')
    for compact in (False,True):
        rows=p.evaluate('c=>qa.inspect(c)',compact)
        print(json.dumps(dict(compact=compact,rows=rows)),flush=True)
        assert len(rows)==12 and all(row['samples']>0 and row['full']==row['helmet']==row['outside']==0 for row in rows)
    browser.close()
