"""Verify a local build before copying it to an authorized release host."""
import hashlib
import json
from pathlib import Path
import re
import sys
import tarfile
from media_policy import ABYSS_MEDIA_POLICY, ABYSS_MEDIA_SUFFIXES, allowed_abyss_media
if len(sys.argv)!=2:
    sys.exit('Usage: python3 check-package.py RELEASE_DIRECTORY')
release=Path(sys.argv[1])
records=json.loads((release/'manifest.json').read_text())
for record in records:
    app=record['app']
    if app not in ['portal','onda','cheat','abyss','nexus','quantum'] or not re.fullmatch('[a-f0-9]{40}',record['commit']):
        sys.exit('Malformed release record')
    archive=release/(app+'.tar.gz')
    h=hashlib.sha256()
    with archive.open('rb') as source:
        for part in iter(lambda:source.read(1048576),b''):h.update(part)
    if (release/(app+'.sha256')).read_text().split()!=[h.hexdigest(),archive.name]:
        sys.exit('Checksum mismatch for '+app)
    with tarfile.open(archive,'r:gz') as tar:
        members={m.name.removeprefix('./'):m for m in tar}
        entry=record['entry']
        if entry not in members or not members[entry].isfile():
            sys.exit('Missing entry for '+app)
        if json.load(tar.extractfile(members['release.json']))!=record:
            sys.exit('Metadata mismatch for '+app)
        if hashlib.sha256(tar.extractfile(members[entry]).read()).hexdigest()!=record['entry_sha256']:
            sys.exit('Entry checksum mismatch for '+app)
        if any(n.startswith(('.git/','data/','config/')) or n in ['.env','.env.local','.env.production'] for n in members):
            sys.exit('Unexpected private directory or configuration in '+app)
        if app=='abyss':
            if record.get('media_policy')!=ABYSS_MEDIA_POLICY:
                sys.exit('Abyss release media policy missing')
            for folder in ABYSS_MEDIA_SUFFIXES:
                prefix='dist-guest/'+folder+'/'
                media=[(name[len(prefix):],m) for name,m in members.items() if name.startswith(prefix)]
                if not media or any(not m.isfile() or not allowed_abyss_media(folder,name) for name,m in media):
                    sys.exit('Unexpected Abyss media in '+folder)
    print(app,record['commit'],h.hexdigest())
