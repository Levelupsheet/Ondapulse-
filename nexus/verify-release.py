"""Read-only Nexus deployment check. Run from the intended release checkout."""
import hashlib
import json
from pathlib import Path
import sys
from urllib.request import urlopen, Request

portal = 'https://www.sheethole.net'
api = 'https://onda.sheethole.net'


def verify_client(mobile=False):
    name='sheety-nexus-mobile.html' if mobile else 'sheety-nexus.html'
    expected=hashlib.sha256(Path(__file__).with_name(name).read_bytes()).hexdigest()
    headers={'Cache-Control':'no-cache'}
    if mobile:
        headers['User-Agent']='iPhone Mobile'
    url = portal + '/nexus'
    with urlopen(Request(url, headers=headers),timeout=30) as response:
        if response.status != 200 or response.geturl()!=url or response.headers.get_content_type()!='text/html':
            raise ValueError('Unexpected Nexus route, status or content type')
        digest=hashlib.sha256()
        total=0
        for chunk in iter(lambda:response.read(1024**2),b''):
            total+=len(chunk)
            if total>64*1024**2:
                raise ValueError('Response exceeds 64 MiB')
            digest.update(chunk)
        if digest.hexdigest()!=expected:
            raise ValueError(f'Found {total:,} bytes with SHA-256 {digest.hexdigest()}, expected {expected}')

def verify_board():
    url=api+'/nexus-api/board'
    with urlopen(Request(url,headers={'Origin':portal,'Cache-Control':'no-cache'}),timeout=15) as response:
        if response.status != 200 or response.geturl()!=url or response.headers.get_content_type()!='application/json':
            raise ValueError('Unexpected board route, status or content type')
        if response.headers.get('Access-Control-Allow-Origin')!=portal or response.headers.get('Access-Control-Allow-Credentials')!='true':
            raise ValueError('The portal cannot load the leaderboard with credentials')
        rows=json.loads(response.read(65536))
        if not isinstance(rows,list) or any(not isinstance(row,dict) or not isinstance(row.get('name'),str) or type(row.get('wins')) is not int for row in rows):
            raise ValueError('Unexpected leaderboard data')

if __name__=='__main__':
    failed=False
    for name,check in [('Nexus desktop',verify_client),('Nexus mobile',lambda:verify_client(True)),('Leaderboard',verify_board)]:
        try:
            check()
            print(name,'passed')
        except (OSError,ValueError) as error:
            print(name,'failed.',error)
            failed=True
    sys.exit(int(failed))
