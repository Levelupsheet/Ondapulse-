"""Check the real distribution with the portal router and a disposable asset tree."""
from pathlib import Path
import tempfile, subprocess, os, re, gzip, hashlib, urllib.request, urllib.error, socket, time, shutil
with tempfile.TemporaryDirectory() as tmp:
 root=Path(tmp)
 for name in ('portal.mjs','sheet-market.mjs'):shutil.copy(Path('../deploy/universe')/name,root)
 for name in re.findall(r":\['([\w.-]+)','", (root/'portal.mjs').read_text()):(root/name).touch()
 shutil.copy('sheety-nexus.html',root)
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0))
  port=sock.getsockname()[1]
 url=f'http://127.0.0.1:{port}/nexus'
 proc=subprocess.Popen(['node','portal.mjs'],cwd=root,env={**os.environ,'PORT':str(port)})
 try:
  for i in range(80):
   try:
    with urllib.request.urlopen(url,timeout=5) as r:
     original=r.read()
     tag=r.headers['ETag']
     assert 'sha256-' in r.headers['Content-Security-Policy']
     break
   except urllib.error.URLError: time.sleep(.1)
  assert original==Path('sheety-nexus.html').read_bytes()
  with urllib.request.urlopen(urllib.request.Request(url,headers={'Accept-Encoding':'gzip'})) as r:
   zipped=r.read()
   assert gzip.decompress(zipped)==original
  try:
   urllib.request.urlopen(urllib.request.Request(url,headers={'If-None-Match':tag}))
   raise AssertionError('missed conditional response')
  except urllib.error.HTTPError as e:assert e.code==304
  print('Local /nexus exact response and gzip round trip, conditional 304 passed',len(original),len(zipped),hashlib.sha256(original).hexdigest())
 finally:
  proc.terminate()
  proc.wait()
