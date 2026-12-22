"""Build pinned product sources and atomically activate a generation on an isolated host."""
import argparse
import contextlib
import datetime as dt
import fcntl
import hashlib
import json
import os
import pwd
import stat
from pathlib import Path
import re
import shutil
import subprocess as sp
import sys
import tempfile
import time
import urllib.error
import urllib.request
from urllib.parse import urljoin

sys.path.insert(0,str(Path(__file__).resolve().parent))
from navigation import integrate
from database import backup_and_migrate
from storage import reclaim_releases
from media_policy import ABYSS_MEDIA_POLICY, ABYSS_MEDIA_SUFFIXES, allowed_abyss_media

REPO = Path(__file__).resolve().parents[2]
PINS = json.loads((REPO / 'deploy/deployment-manifest.json').read_text())
APPS = ['portal', 'onda', 'cheat', 'abyss']
ROOMS = ['nexus', 'quantum']
PRODUCTS = APPS + ROOMS
ROOM_SOURCES = ['package.json', 'package-lock.json', 'service.mjs', 'rooms.mjs', 'schema.sql']
def run(*args, cwd=None, env=None):
    sp.run(args, cwd=cwd, env=env, check=True)

def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1048576), b''):
            h.update(chunk)
    return h.hexdigest()

# Owner confirmed public website use of this exact video on 2026-12-03.
PORTAL_NEBULA = 'black-hole-nebula-moewalls-com.mp4'
PORTAL_NEBULA_SHA256 = '2f6e6bd450a6630a0ec5b1d3c33538b2a899bc0f7e6822eebc15791898cc24ef'
PORTAL_DARK_SPACE = 'black-hole-dark-space-1-moewalls-com.mp4'
PORTAL_DARK_SPACE_SHA256 = 'd61bd10a22ed4940538e0f912375cccdfb5cee6a404ea403b824e913fb578963'

def checkout_product(app, source, config, local):
    pin=PINS[app]
    revision=pin['revision']
    if not re.fullmatch('[0-9a-f]{40}', revision):
        raise ValueError('Expected a pinned commit')
    # A portal build may already have checked out Abyss in this private work directory.
    if source.is_dir():
        return
    if app in config.get('verified_tree_cache',{}):
        tree=pin['tree']
        mirror=Path(config['verified_tree_cache'][app]).resolve(strict=True)
        run('git','clone','--quiet','--no-checkout','--no-hardlinks',str(mirror),str(source))
        if sp.check_output(['git','cat-file','-t',tree],cwd=source,text=True).strip()!='tree':
            raise ValueError('Missing pinned source tree')
        run('git','read-tree',tree,cwd=source)
        run('git','checkout-index','--all',cwd=source)
    else:
        run('git','init','-q',str(source))
        origin = local.get(app)
        if not origin:
            upstream=sp.run(['git','config','--get','remote.origin.url'],cwd=REPO,capture_output=True,text=True).stdout.strip()
            transport='git@github.com:' if upstream.lower().startswith(('git@github.com:','ssh://git@github.com/')) else 'https://github.com/'
            origin=transport+pin['repository']+'.git'
        run('git','fetch','--quiet','--depth=1',origin,revision,cwd=source)
        run('git','checkout','--quiet','--detach','FETCH_HEAD',cwd=source)
        if sp.check_output(['git','rev-parse','HEAD'],cwd=source,text=True).strip()!=revision:
            raise ValueError('Source commit mismatch')

def portal_video_env(work, config, local):
    settings=dict(config.get('portal_build',{}))
    # An explicitly configured different asset must satisfy its own rights gate.
    if settings.get('PORTAL_APPROVED_VIDEO') and settings.get('PORTAL_VIDEO_RIGHTS_VERIFIED') != 'true':
        raise ValueError('Verified rights required for configured portal video')
    source=work/'abyss'
    checkout_product('abyss',source,config,local)
    def approved(name, checksum):
        video=source/name
        if video.is_symlink() or not video.is_file() or digest(video)!=checksum:
            raise ValueError('Approved portal video is missing or does not match the reviewed asset: '+name)
        return str(video)
    if not settings.get('PORTAL_APPROVED_VIDEO'):
        settings.update(PORTAL_APPROVED_VIDEO=approved(PORTAL_NEBULA,PORTAL_NEBULA_SHA256),
                        PORTAL_VIDEO_RIGHTS_VERIFIED='true')
    settings.update(PORTAL_UNIVERSE_VIDEO=approved(PORTAL_DARK_SPACE,PORTAL_DARK_SPACE_SHA256),
                    PORTAL_UNIVERSE_VIDEO_RIGHTS_VERIFIED='true')
    return settings

def landing_assets(html):
    paths=set(re.findall(r'["\'](/orbit/assets/[\w.-]+-[\w-]{8,}\.(?:webp|js|css))["\']', html))
    for name,ext in [('planet-', '.js'),('renderer-', '.js'),('planet-', '.css'),('planet-kestrel-', '.webp')]:
        if not any(p.startswith('/orbit/assets/'+name) and p.endswith(ext) for p in paths):
            raise ValueError('Incomplete Kestrel IX entry')
    return sorted(paths)

def validate_planet(guest):
    html=(guest/'orbit/planet.html').read_text()
    for path in landing_assets(html):
        if not (guest/path[1:]).stat().st_size:
            raise ValueError('Empty Kestrel IX asset')
    for n in range(1,4):
        for lod in range(2):
            if not any(p.stat().st_size for p in (guest/'orbit/assets').glob(f'hull-{n}-{lod}-*.glb')):
                raise ValueError('Missing Kestrel IX hull')

def build(app, out, work, config, local):
    source=work/app
    if app=='portal':
        revision=sp.check_output(['git','rev-parse','HEAD'],cwd=REPO,text=True).strip()
        if sp.check_output(['git','status','--porcelain','--','ecosystem','quantum','nexus/sheety-nexus.html','nexus/sheety-nexus-mobile.html','nexus/hd','deploy/universe/portal.mjs'],cwd=REPO):
            raise ValueError('Commit portal changes before packaging')
        shutil.copytree(REPO/'ecosystem',source)
    elif app in ROOMS:
        revision=sp.check_output(['git','rev-parse','HEAD'],cwd=REPO,text=True).strip()
        if sp.check_output(['git','status','--porcelain','--',app],cwd=REPO):
            raise ValueError('Commit '+app+' changes before packaging')
        room_sources=ROOM_SOURCES+['rules.mjs' if app=='nexus' else 'src/sim.mjs']
        for name in room_sources:
            dest=source/name
            dest.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(REPO/app/name,dest)
    else:
        revision=PINS[app]['revision']
        checkout_product(app,source,config,local)
    out.mkdir()
    commands = []
    def step(*cmd, env=None):
        build_env={**os.environ, 'NODE_OPTIONS':os.environ.get('NODE_OPTIONS','--max-old-space-size=2048'),
                   'NEXT_TELEMETRY_DISABLED':'1'}
        if env is not None:build_env.update(env)
        run(*cmd,cwd=source,env=build_env)
        commands.append(' '.join(cmd))
    if app == 'portal':
        video_env=portal_video_env(work,config,local)
        step('npm','ci','--ignore-scripts','--no-audit','--no-fund')
        three = source/'node_modules/three'
        shutil.copy2(three/'build/three.module.min.js',source/'three.module.min.js')
        shutil.copy2(three/'LICENSE',source/'three-LICENSE.txt')
        step('node','build.mjs',env=video_env)
        shutil.copy2(REPO/'deploy/universe/portal.mjs',out/'portal.mjs')
        shutil.copy2(REPO/'deploy/universe/sheet-market.mjs',out/'sheet-market.mjs')
        modular=os.environ.get('SHEETY_QUANTUM_V3')=='1'
        if modular:
            orbit=Path(os.environ['SHEETY_ORBIT_DIST']).resolve(strict=True)
            shutil.copy2(orbit/'quantum.html',source/'quantum-sheet.html')
            shutil.copytree(orbit/'assets',source/'orbit/assets',ignore=shutil.ignore_patterns('planet-*'))
            shutil.copy2(orbit/'THREE-LICENSE.txt',source/'orbit/THREE-LICENSE.txt')
        else:
            shutil.copy2(REPO/'quantum/quantum-sheet.html',source/'quantum-sheet.html')
        shutil.copy2(REPO/'nexus/sheety-nexus.html',source/'sheety-nexus.html')
        shutil.copy2(REPO/'nexus/sheety-nexus-mobile.html',source/'sheety-nexus-mobile.html')
        hd=REPO/'nexus/hd'
        entries=json.loads((hd/'index.json').read_text())
        if len(entries)!=16 or not 50_000_000<=sum(e['bytes'] for e in entries)<=150_000_000:
            raise ValueError('Incomplete Nexus HD manifest')
        packed=source/'nexus-hd'
        packed.mkdir()
        shutil.copy2(hd/'index.json',packed/'index.json')
        for entry in entries:
            name=entry['name']
            if not name.replace('-','').isalpha(): raise ValueError('Invalid HD asset name')
            texture=hd/(name+'.png')
            if texture.stat().st_size!=entry['bytes'] or digest(texture)!=entry['hash']:
                raise ValueError('Invalid HD texture '+name)
            shutil.copy2(texture,packed/texture.name)
        files=['nexus-hd','sheety-nexus-mobile.html','sheety-nexus.html','quantum-sheet.html','dock-shuttle.png','station-flight.js','galaxy-map.js','three.module.min.js','three-LICENSE.txt','orbital-observatory.webp','index.html','gaming.html','rewards.html','sweepstakes.html','community.js','community.css','rewards.css','rewards.js','pay.html','sheet.html','pay.css','pay-staging.js','sheet-market.js','whitepaper.html','privacy.html','whitepaper.css','universe.css','experience.js','scenes.js','universe-icon.svg']
        if modular: files.append('orbit')
        if (source/'horizon.mp4').is_file():
            if video_env.get('PORTAL_VIDEO_RIGHTS_VERIFIED') != 'true':
                raise ValueError('Verified rights required to package video')
            files.append('horizon.mp4')
        if (source/'horizon-poster.jpg').is_file():
            files.append('horizon-poster.jpg')
        if (source/'universe-background.mp4').is_file():
            if video_env.get('PORTAL_UNIVERSE_VIDEO_RIGHTS_VERIFIED') != 'true':
                raise ValueError('Verified rights required to package Universe video')
            files.append('universe-background.mp4')
            if (source/'universe-poster.jpg').is_file():
                files.append('universe-poster.jpg')
    elif app in ROOMS:
        step('npm','ci','--ignore-scripts','--omit=dev','--no-audit','--no-fund')
        files=room_sources+['node_modules']
    else:
        step('npm','ci','--no-audit','--no-fund')
        origin=config.get('portal_build',{}).get('PORTAL_ORIGIN','https://www-staging.sheethole.net')
        if app == 'cheat':
            integrate(app,source,origin)
            step('npm','run','prisma:generate')
            step('npm','test')
        if app=='abyss' and PINS[app].get('planet')=='kestrel-v3':
            # Always compile the companion runtime from the pinned Onda tree.
            companion=work/'onda'
            checkout_product('onda',companion,config,local)
            if digest(companion/'server/abyss-simulation.js')!=digest(source/'src/abyss-simulation.js'):
                raise ValueError('Abyss simulation mismatch')
            orbit=companion/'orbit'
            for args in [('ci','--ignore-scripts','--no-audit','--no-fund'),('test',),('run','build')]:
                run('npm',*args,cwd=orbit)
                commands.append('orbit npm '+' '.join(args))
            step('npm','run','build',env={'VITE_ABYSS_ENCOUNTERS':'1','VITE_ABYSS_PLANET':'1','SHEETY_ORBIT_DIST':str((orbit/'dist').resolve())})
            validate_planet(source/'dist-guest')
        else:
            step('npm','run','build')
        if app in ('onda','abyss'): integrate(app,source,origin)
        if app == 'onda':
            # Root dependency installation covers the Onda suite. Multiplayer
            # packages have their own locked dependencies and separate CI jobs.
            tests=sorted(str(p.relative_to(source)) for p in (source/'test').rglob('*.test.js'))
            if not tests: raise ValueError('Missing Onda server tests')
            step('node','--test',*tests)
            step('npm','prune','--omit=dev','--no-audit','--no-fund')
            files=['server','quantum/src/sim.mjs','quantum/src/wormhole.mjs','dist','deploy/ec2/job.js','package.json','package-lock.json','node_modules']
        elif app == 'abyss':
            step('npm','test')
            media_root=source/'dist-guest'
            for folder in ABYSS_MEDIA_SUFFIXES:
                paths=list((media_root/folder).iterdir())
                if not paths or any(not path.is_file() or path.is_symlink() or not allowed_abyss_media(folder,path.name) for path in paths):
                    raise ValueError('Unexpected Abyss release media in '+folder)
            files=['dist-guest','package.json','server.js','sheet-auth.js']
        else:
            files=['.next','public','prisma','package.json','package-lock.json','next.config.mjs','node_modules']
    for item in files:
        src, dest = source/item, out/item
        dest.parent.mkdir(parents=True,exist_ok=True)
        if src.is_dir():
            shutil.copytree(src,dest,symlinks=True,ignore=shutil.ignore_patterns('cache') if item=='.next' else None)
        else:
            shutil.copy2(src,dest)
    expected = {'portal':'index.html','onda':'dist/index.html','abyss':'dist-guest/SheeTyGame.html','cheat':'.next/BUILD_ID',**dict.fromkeys(ROOMS,'service.mjs')}[app]
    if not (out/expected).stat().st_size:
        raise ValueError('Missing production entry point')
    manifest = {'app':app,'commit':revision,'built_utc':dt.datetime.now(dt.timezone.utc).isoformat(),
                'node':sp.check_output(['node','-v'],text=True).strip(),'steps':commands,
                'entry':expected,'entry_sha256':digest(out/expected)}
    migration_files = ([out/'server/schema.sql'] if app=='onda' else sorted((out/'prisma/migrations').glob('*/migration.sql')) if app=='cheat' else [])
    manifest['migrations']={str(path.relative_to(out)):digest(path) for path in migration_files}
    manifest['schema_digest']=hashlib.sha256(json.dumps(manifest['migrations'],sort_keys=True).encode()).hexdigest() if migration_files else None
    manifest['environment']= {'onda':['DATABASE_URL','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','ONDAPULSE_PUBLIC_ORIGIN','ONDAPULSE_SESSION_SECRET'], 'cheat':['DATABASE_URL','AUTH_SECRET','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REDIRECT_URI'], 'portal':['PORT'], 'abyss':['PORT'],**{room:['PORT',room.upper()+'_DATABASE_URL'] for room in ROOMS}}[app]
    if app=='portal':
        manifest['nexus_hd']=entries
        manifest['nexus_mobile_sha256']=digest(out/'sheety-nexus-mobile.html')
        manifest['nexus_sha256']=digest(out/'sheety-nexus.html')
        manifest['quantum_sha256']=digest(out/'quantum-sheet.html')
    if app=='portal' and (out/'horizon.mp4').is_file():
        manifest['background_video_sha256']=digest(out/'horizon.mp4')
        if (out/'universe-background.mp4').is_file():
            manifest['universe_video_sha256']=digest(out/'universe-background.mp4')
    if app in ('onda','abyss') and PINS['abyss'].get('planet')=='kestrel-v3':
        manifest['planet']='kestrel-v3'
        manifest['flight_pair']={k:PINS[k]['revision'] for k in ('onda','abyss')}
        if app=='onda':
            (out/'server/abyss-kestrel-v3').write_text(PINS['abyss']['revision']+'\n')
    if app=='abyss':
        manifest['media_policy']=PINS[app]['media_policy']
    (out/'release.json').write_text(json.dumps(manifest,indent=2)+'\n')
    archive=out.parent/(app+'.tar.gz')
    run('tar','-czf',str(archive),'-C',str(out),'.')
    (out.parent/(app+'.sha256')).write_text(digest(archive)+'  '+archive.name+'\n')
    return manifest

def link(path, target):
    temp=path.with_name('.'+path.name+'.next')
    temp.unlink(missing_ok=True)
    temp.symlink_to(target)
    temp.replace(path)

def unit(env,app):
    return 'sheety-'+env+'-'+app+'.service'

def restart(env,app):
    run('sudo','-n','systemctl','restart',unit(env,app))

def check(app,conf):
    url=conf['health'][app]
    if not (url.startswith('https://') or re.match(r'^http://127\.0\.0\.1:\d+/',url)):
        raise ValueError('Health endpoint requires HTTPS or loopback')
    with urllib.request.urlopen(url,timeout=5) as r:
        data=r.read(1048576)
        if r.geturl()!=url or r.status!=200:
            raise ValueError(app+' unexpected response')
        if app=='onda' and json.loads(data).get('database') is not True:
            raise ValueError('Finance database unavailable')
        if app=='abyss' and data.strip()!=b'ok':
            raise ValueError('Unexpected game health response')
        if app=='portal' and b'SheeTy Universe' not in data:
            raise ValueError('Unexpected portal response')
        if app=='cheat' and b'<html' not in data.lower():
            raise ValueError('Unexpected education response')

    if app in ROOMS:
        if not isinstance(json.loads(data).get('rooms'), int):
            raise ValueError(app+' invalid room health response')
        check_room_board(app,url)
    boundary={'cheat':('/api/auth/me',401), 'abyss':('/api/claim-ship',410)}
    if app in boundary:
        path, expected_status=boundary[app]
        request_url=urljoin(url,path)
        try:
            with urllib.request.urlopen(request_url,timeout=5):
                raise ValueError(app+' protected endpoint unexpectedly available')
        except urllib.error.HTTPError as error:
            if error.code!=expected_status or error.geturl()!=request_url: raise
            if app=='cheat' and json.load(error).get('authenticated') is not False:
                raise ValueError('Unexpected education session state')

def check_room_board(app,origin):
    url=urljoin(origin,'/'+app+'-api/board')
    request=urllib.request.Request(url,headers={'Origin':'https://www.sheethole.net'})
    with urllib.request.urlopen(request,timeout=5) as response:
        if (response.geturl()!=url or response.status!=200 or
            response.headers.get('Access-Control-Allow-Origin')!='https://www.sheethole.net' or
            response.headers.get('Access-Control-Allow-Credentials')!='true' or
            response.headers.get_content_type()!='application/json'):
            raise ValueError(app+' invalid board response')
        if not isinstance(json.load(response),list):
            raise ValueError(app+' invalid board payload')

    # A public board alone cannot prove that credentialed account requests
    # reach the room service. Never use operator cookies during a release.
    url=urljoin(origin,'/'+app+'-api/me')
    request=urllib.request.Request(url,headers={'Origin':'https://www.sheethole.net'})
    try:
        with urllib.request.urlopen(request,timeout=5):
            raise ValueError(app+' unexpectedly accepted an anonymous session')
    except urllib.error.HTTPError as error:
        if (error.code!=401 or error.geturl()!=url or
            error.headers.get('Access-Control-Allow-Origin')!='https://www.sheethole.net' or
            error.headers.get('Access-Control-Allow-Credentials')!='true' or
            error.headers.get_content_type()!='application/json' or json.load(error)!={}):
            raise ValueError(app+' invalid account route or CORS configuration') from error

def check_public(app,conf):
    if app in ROOMS:
        check_room_board(app,conf['portal_build']['ONDA_LAUNCH_ORIGIN'])
        return
    origins={'portal':'PORTAL_ORIGIN','onda':'ONDA_LAUNCH_ORIGIN','cheat':'EDUCATION_ORIGIN','abyss':'ABYSS_LAUNCH_ORIGIN'}
    origin=conf['portal_build'][origins[app]]
    path={'portal':'/','onda':'/api/health','cheat':'/','abyss':'/healthz'}[app]
    check(app,{'health':{app:origin+path}})

def check_quantum(origin, expected_sha256):
    url=urljoin(origin,'/quantum')
    with urllib.request.urlopen(url,timeout=10) as response:
        if response.geturl()!=url or response.status!=200 or response.headers.get_content_type()!='text/html':
            raise ValueError('Unexpected Quantum SheeT response')
        if hashlib.sha256(response.read(15*1024**2+1)).hexdigest()!=expected_sha256:
            raise ValueError('Quantum SheeT build does not match release manifest')

def check_nexus_hd(origin, entries):
    for item in entries:
        url=urljoin(origin,'/nexus-hd/'+item['hash']+'/'+item['name']+'.png')
        with urllib.request.urlopen(urllib.request.Request(url,method='HEAD'),timeout=10) as r:
            if r.status!=200 or r.geturl()!=url or r.headers.get_content_type()!='image/png' or r.headers.get('Content-Length')!=str(item['bytes']):
                raise ValueError('Nexus HD asset missing '+item['name'])

def check_nexus(origin, expected_sha256, mobile=False):
    url=urljoin(origin,'/nexus')
    request=urllib.request.Request(url,headers={'User-Agent':'iPhone Mobile'} if mobile else {})
    with urllib.request.urlopen(request,timeout=30) as response:
        if response.geturl()!=url or response.status!=200 or response.headers.get_content_type()!='text/html':
            raise ValueError('Unexpected SheeTy Nexus response')
        digest = hashlib.sha256()
        total = 0
        for chunk in iter(lambda: response.read(1024**2), b''):
            total += len(chunk)
            if total > 64*1024**2:
                raise ValueError('Oversized SheeTy Nexus response')
            digest.update(chunk)
        if digest.hexdigest()!=expected_sha256:
            raise ValueError('SheeTy Nexus build does not match release manifest')

def check_flight_pair(onda,abyss,planet=False):
    with urllib.request.urlopen(urljoin(onda,'/api/health'),timeout=5) as r:
        state=json.load(r)
    if state.get('abyssRules')!='abyss-fixed-step-v12' or state.get('abyssLive') is not True:
        raise ValueError('Abyss v12 requires the live Onda flight service and rewards ledger')
    with urllib.request.urlopen(urljoin(abyss,'/'),timeout=5) as r:
        if r.headers.get('X-Abyss-Live')!='1' or b'LIVE \xc2\xb7 V12' not in r.read(131072):
            raise ValueError('Abyss v12 hangar or ABYSS_SP_EARNING unavailable')

    if planet:
        if not state.get('abyssPlanet'):
            raise ValueError('Kestrel authority is disabled')
        with urllib.request.urlopen(urljoin(abyss,'/orbit/planet.html'),timeout=6) as r:
            paths=landing_assets(r.read(131072).decode())
        for path in paths:
            request=urllib.request.Request(urljoin(abyss,path),method='HEAD')
            with urllib.request.urlopen(request,timeout=6) as r:
                if r.status!=200 or r.headers.get_content_type()=='text/html':
                    raise ValueError('Kestrel asset not served')

def activate(env, root, target, selected, conf):
    current=root/'current'
    old=current.resolve() if current.is_symlink() else None
    link(current,target)
    def wait_healthy(app):
        for attempt in range(20):
            try:
                if conf.get('managed_install')==1 and sp.run(['systemctl','is-active','--quiet',unit(env,app)]).returncode:
                    raise ValueError('Service inactive')
                check(app,conf)
                return
            except (OSError, ValueError):
                if attempt==19: raise
                time.sleep(1)
    try:
        for app in selected: restart(env,app)
        for app in selected: wait_healthy(app)
        if conf.get('public_routing_verified'):
            for app in selected: check_public(app,conf)
        if 'portal' in selected:
            portal_manifest=json.loads((target/'portal'/'release.json').read_text())
            quantum_sha256=portal_manifest.get('quantum_sha256')
            if quantum_sha256:
                check_quantum(conf['health']['portal'],quantum_sha256)
                if conf.get('public_routing_verified'):
                    check_quantum(conf['portal_build']['PORTAL_ORIGIN'],quantum_sha256)
            entries=portal_manifest.get('nexus_hd')
            if entries:
                check_nexus_hd(conf['health']['portal'],entries)
                if conf.get('public_routing_verified'):
                    check_nexus_hd(conf['portal_build']['PORTAL_ORIGIN'],entries)
            mobile_sha=portal_manifest.get('nexus_mobile_sha256')
            if mobile_sha:
                check_nexus(conf['health']['portal'],mobile_sha,mobile=True)
                if conf.get('public_routing_verified'):
                    check_nexus(conf['portal_build']['PORTAL_ORIGIN'],mobile_sha,mobile=True)
            nexus_sha256=portal_manifest.get('nexus_sha256')
            if nexus_sha256:
                check_nexus(conf['health']['portal'],nexus_sha256)
                if conf.get('public_routing_verified'):
                    check_nexus(conf['portal_build']['PORTAL_ORIGIN'],nexus_sha256)
        if conf.get('verify_flight_pair'):
            pair=[json.loads((target/a/'release.json').read_text()).get('flight_pair') for a in ('onda','abyss')]
            if pair[0]!=pair[1]:
                raise ValueError('Flight generation mismatch')
            check_flight_pair(conf['health']['onda'],conf['health']['abyss'],bool(pair[0]))
            if conf.get('public_routing_verified'):
                sites=conf['portal_build']
                check_flight_pair(sites['ONDA_LAUNCH_ORIGIN'],sites['ABYSS_LAUNCH_ORIGIN'],bool(pair[0]))
    except BaseException:
        if old: link(current,old)
        else: current.unlink()
        failures=[]
        for app in selected:
            try:
                if old and (old/app).is_dir():
                    restart(env,app)
                    wait_healthy(app)
                    if conf.get('public_routing_verified'):check_public(app,conf)
                else: run('sudo','-n','systemctl','stop',unit(env,app))
            except Exception:
                failures.append(app)
        if failures:
            raise RuntimeError('Previous generation needs operator recovery: '+', '.join(failures))
        raise
    if old: link(root/'previous',old)

@contextlib.contextmanager
def quiet_writers(env, root, selected, conf):
    managed=conf.get('managed_install')==1 and (root/'current').is_symlink()
    stopped_apps=[]
    stopped_timers=[]
    try:
        if managed:
            if 'onda' in selected:
                for job in ['full','intraday','crypto']:
                    timer=f'sheety-{env}-scan-{job}.timer'
                    if sp.run(['systemctl','is-active','--quiet',timer]).returncode==0:
                        run('sudo','-n','systemctl','stop',timer)
                        stopped_timers.append(timer)
                for job in ['full','intraday','crypto']:
                    service=f'sheety-{env}-scan-{job}.service'
                    if sp.run(['systemctl','is-active','--quiet',service]).returncode==0:
                        run('sudo','-n','systemctl','stop',service)
            for app in ['onda','cheat']:
                if app in selected and (root/'current'/app).is_dir():
                    run('sudo','-n','systemctl','stop',unit(env,app))
                    stopped_apps.append(app)
        yield
    except BaseException:
        for app in stopped_apps:restart(env,app)
        raise
    finally:
        for timer in stopped_timers:run('sudo','-n','systemctl','restart',timer)

def prepare_cheat_data(data, account):
    """Grant access only to deployment-owned entries; service-owned files already
    have owner access and cannot have their ACL modified by the deployment user.
    Validate the persistent tree before applying any ACLs. Never follow links."""
    deploy_uid=os.getuid()
    deploy_user=pwd.getpwuid(deploy_uid).pw_name
    service_uid=pwd.getpwnam(account).pw_uid
    if service_uid in (0,deploy_uid):
        raise ValueError('Expected distinct non-root education service account')
    data=Path(data)
    entries=[]
    def inspect(path):
        info=path.lstat()
        is_dir=stat.S_ISDIR(info.st_mode)
        if not is_dir and (not stat.S_ISREG(info.st_mode) or info.st_nlink!=1):
            raise ValueError('Unexpected link or special file in education data: '+str(path))
        if info.st_uid not in (deploy_uid,service_uid):
            raise ValueError('Unexpected owner in education data; review ownership before deploying: '+str(path))
        if not os.access(path,os.R_OK|(os.X_OK if is_dir else 0)):
            raise ValueError('Deployment account cannot read education data for backups: '+str(path))
        if info.st_uid==service_uid:
            required=stat.S_IRUSR|stat.S_IWUSR|(stat.S_IXUSR if is_dir else 0)
            if info.st_mode & required != required:
                raise ValueError('Education service owner lacks required access: '+str(path))
        entries.append((path,info.st_uid,is_dir))
    inspect(data)
    if not entries[0][2] or entries[0][1]!=deploy_uid:
        raise ValueError('Education data root must be a deployment-owned directory')
    def walk_error(error):
        raise error
    for parent,dirs,files in os.walk(data,followlinks=False,onerror=walk_error):
        for name in dirs+files:
            inspect(Path(parent)/name)
    for path,uid,is_dir in entries:
        if uid==service_uid:
            continue
        run('setfacl','-m','u:'+account+':'+('rwx' if is_dir else 'rw-'),str(path))
        if is_dir:
            run('setfacl','-m','d:u:'+deploy_user+':rwx,d:u:'+account+':rwx',str(path))

def main():
    p=argparse.ArgumentParser()
    envs=p.add_mutually_exclusive_group()
    for name in ['staging','production']: envs.add_argument('--'+name,action='store_true')
    scope=p.add_mutually_exclusive_group()
    for name in PRODUCTS+['all','shared']: scope.add_argument('--'+name,action='store_true')
    scope.add_argument('--abyss-live',action='store_true',help='Release the flight server and game together')
    mode=p.add_mutually_exclusive_group()
    for name in ['build-only','status','rollback','dry-run']: mode.add_argument('--'+name,action='store_true')
    p.add_argument('--approve-production',action='store_true')
    args=p.parse_args()
    env='production' if args.production else 'staging'
    root=Path(os.environ.get('UNIVERSE_ROOT','/opt/sheety-universe')).resolve()/env
    cfg=root/'config/deployment.json'
    conf=json.loads(cfg.read_text()) if cfg.exists() else {}
    if args.shared: p.error('Shared identity, rewards and membership services have no deployable release.')
    rooms=conf.get('multiplayer_services',[])
    if not isinstance(rooms,list) or any(room not in ROOMS for room in rooms) or len(set(rooms))!=len(rooms):
        p.error('multiplayer_services must list Nexus and/or Quantum by their lowercase names')
    selected=next((a for a in PRODUCTS if getattr(args,a)),None)
    if args.production and selected in ROOMS and selected not in rooms and not (args.build_only or args.dry_run):
        p.error('Provision '+selected+' and enable it in multiplayer_services first')
    apps=[selected] if selected else APPS+rooms
    if args.abyss_live:
        if args.rollback: p.error('Rollback applies to the entire previous generation')
        apps=['onda','abyss']
    if 'abyss' in apps:
        if PINS['abyss'].get('media_policy') != ABYSS_MEDIA_POLICY:
            p.error('Abyss requires the reviewed owner-authorized guest release')
        if 'portal' in apps:
            portal_build=conf.setdefault('portal_build', {})
            abyss_origin='https://abyss' + ('-staging' if env=='staging' else '') + '.sheethole.net'
            if portal_build.get('ABYSS_LAUNCH_ORIGIN') not in (None,'',abyss_origin):
                p.error('Abyss launch origin must match the deployment environment')
            portal_build['ABYSS_LAUNCH_ORIGIN']=abyss_origin
    if args.dry_run:
        print(env,root,apps,PINS);return
    if args.status:
        missing=[]
        for app in apps:
            if (root/'current'/app/'release.json').exists():
                try:
                    if conf.get('managed_install')==1 and sp.run(['systemctl','is-active','--quiet',unit(env,app)]).returncode:
                        raise ValueError('Service inactive')
                    check(app,conf)
                    if conf.get('public_routing_verified'): check_public(app,conf)
                    print(app,'healthy',conf['health'][app] if not conf.get('public_routing_verified') else
                      conf['portal_build'][{'portal':'PORTAL_ORIGIN','onda':'ONDA_LAUNCH_ORIGIN','cheat':'EDUCATION_ORIGIN','abyss':'ABYSS_LAUNCH_ORIGIN',**dict.fromkeys(ROOMS,'ONDA_LAUNCH_ORIGIN')}[app]])
                except (OSError,ValueError):
                    print(app,'unhealthy');missing.append(app)
            else:
                print(app,'undeployed')
                missing.append(app)
        if missing: sys.exit(1)
        return
    if args.production and not args.build_only and not args.approve_production:
        p.error('Use --production --approve-production only after owner approval')
    if os.getuid()==0: p.error('Run releases under the dedicated non-root account')
    os.umask(0o077)
    root.mkdir(parents=True,exist_ok=True)
    logs=root/'logs'
    logs.mkdir(exist_ok=True)
    def record(event, **fields):
        with (logs/'deployments.jsonl').open('a') as log:
            print(json.dumps({'utc':dt.datetime.now(dt.timezone.utc).isoformat(),'event':event,'environment':env,'apps':apps,**fields}),file=log)
    with (root/'.release.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        record('started',mode='rollback' if args.rollback else 'build' if args.build_only else 'deploy')
        if args.rollback:
            if not args.all and any(getattr(args,a) for a in PRODUCTS): p.error('Rollback applies to the entire previous generation')
            target=(root/'previous').resolve(strict=True)
            old=(root/'current').resolve(strict=True)
            changed=[a for a in APPS+rooms if (target/a).resolve()!=(old/a).resolve()]
            if any(not (target/a).is_dir() for a in changed):
                p.error('Previous generation lacks a selected service; operator must retire it explicitly')
            if conf.get('managed_install') == 1:
                from database import ensure_compatible
                for app in ['onda','cheat']:
                    if app in changed:
                        previous=json.loads((target/app/'release.json').read_text())
                        current=json.loads((old/app/'release.json').read_text())
                        ensure_compatible(previous,current,old/app,target/app)
            activate(env,root,target,changed,conf)
            record('rollback-healthy',generation=target.name)
            print('Rollback active and healthy:',target.name)
            return
        if not args.build_only:
            if not shutil.which('setfacl'): p.error('Install ACL tooling for isolated service accounts')
            for app in apps:
                if app not in conf.get('health',{}): p.error('Missing health configuration for '+app)
                if sp.run(['systemctl','cat',unit(env,app)],stdout=sp.DEVNULL).returncode:
                    p.error('Missing isolated unit '+unit(env,app))
        if conf.get('managed_install')==1 and shutil.disk_usage(root).free<5*1024**3:
            try:
                retired=reclaim_releases(root)
            except ValueError as error:
                p.error('Automatic release cleanup refused: '+str(error))
            if retired:
                record('old-releases-retired',generations=retired)
                print('Retired unreachable release generations:',', '.join(retired),flush=True)
            free=shutil.disk_usage(root).free
            if free<5*1024**3:
                p.error('At least 5 GiB free storage required for a release; %.2f GiB available after safe cleanup. Backups and active/rollback releases were retained.'%(free/1024**3))
        release=root/'releases'/dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
        release.mkdir(parents=True)
        with tempfile.TemporaryDirectory(dir=root) as work:
            records=[]
            for app in apps:
                records.append(build(app,release/app,Path(work),conf,conf.get('repository_mirrors',{})))
                if app=='abyss' and 'onda' in apps:
                    for filename in ('abyss-simulation.js','abyss-loadout.js'):
                        if digest(release/'onda'/'server'/filename)!=digest(Path(work)/app/'src'/filename):
                            raise ValueError('Flight rules differ between Onda and Abyss: '+filename)
                shutil.rmtree(Path(work)/app)
        run(str(REPO/'deploy/universe/archive-config.sh'),str(release))
        (release/'manifest.json').write_text(json.dumps(records,indent=2)+'\n')
        print('Built',release,flush=True)
        record('built',generation=release.name)
        run('python3',str(REPO/'deploy/universe/check-package.py'),str(release))
        if args.build_only:return
        for app in PRODUCTS:
            prior=root/'current'/app
            if app not in apps and prior.is_dir(): (release/app).symlink_to(prior.resolve())
        with quiet_writers(env,root,apps,conf):
            backups=root/'backups'
            backups.mkdir(exist_ok=True)
            run('tar','-czf',str(backups/(release.name+'-config.tar.gz')),'-C',str(root),'config')
            if 'cheat' in apps and (root/'data'/'cheat').is_dir():
                prepare_cheat_data(root/'data'/'cheat','sheety-'+env+'-cheat')
                run('tar','-czf',str(backups/(release.name+'-education-data.tar.gz')),'-C',str(root/'data'),'cheat')
            for app in ['onda','cheat']:
                if app in apps:
                    if conf.get('managed_install') == 1:
                        record_for_app=records[apps.index(app)]
                        prev=root/'current'/app/'release.json'
                        previous=json.loads(prev.read_text()) if prev.is_file() else None
                        backup=root/'backups'/(release.name+'-'+app+'.dump')
                        backup_and_migrate(root,app,release/app,record_for_app,backup,previous)
                        continue
                    service=conf['pg_services'][app]
                    if not re.fullmatch(r'[A-Za-z0-9_-]+',service): raise ValueError('Invalid pg_service name')
                    envfile=root/'config'/(app+'.env')
                    if stat.S_IMODE(envfile.stat().st_mode) & 0o077:
                        raise ValueError(app+' environment file must be private')
                    # Accept literal single-line assignments to avoid evaluating shell code.
                    database_url=None
                    for line in envfile.read_text().splitlines():
                        if line.startswith('DATABASE_URL='):
                            database_url=line.split('=',1)[1].strip().strip('"').strip("'")
                    if not database_url: raise ValueError('Missing '+app+' DATABASE_URL')
                    identity_sql="select concat(current_database(),':',inet_server_addr(),':',inet_server_port(),':',current_user)"
                    profile=sp.check_output(['psql','service='+service,'-XAtw','-v','ON_ERROR_STOP=1','-c',identity_sql])
                    from urllib.parse import urlsplit, parse_qsl, urlencode, urlunsplit
                    parts=urlsplit(database_url)
                    pg_url=urlunsplit(parts._replace(query=urlencode([(k,v) for k,v in parse_qsl(parts.query) if k not in ('schema','connection_limit','pool_timeout')])))
                    actual=sp.check_output(['psql','-XAtw','-v','ON_ERROR_STOP=1','-c',identity_sql],env={**os.environ,'PGDATABASE':pg_url})
                    if actual!=profile: raise ValueError('Dump profile differs from '+app+' runtime database')
                    backup=root/'backups'/(release.name+'-'+app+'.dump')
                    backup.parent.mkdir(exist_ok=True)
                    run(str(REPO/'deploy/universe/backup.sh'),service,str(backup))
                    record_for_app=records[apps.index(app)]
                    approved=conf.get('schema_verified',{}).get(app)
                    if approved not in {record_for_app['commit'],record_for_app['schema_digest']}:
                        raise ValueError('Verify isolated database migrations for '+app+' at the release commit')
            if 'cheat' in apps:
                data=root/'data'/'cheat'
                if not data.is_dir(): raise ValueError('Initialize education data from a verified backup')
                (release/'cheat'/'data').symlink_to(data)
            for app in PRODUCTS:
                if not (release/app).is_dir(): continue
                account='sheety-'+env+'-'+app
                for parent in [root.parent,root,root/'releases',release]:
                    run('setfacl','-m','u:'+account+':--x',str(parent))
                if app in apps:
                    run('setfacl','-R','-P','-m','u:'+account+':r-X',str(release/app))
                    if app=='cheat':
                        run('setfacl','-m','u:'+account+':--x',str(root/'data'))
                        cache=release/app/'.next/cache'
                        cache.mkdir(exist_ok=True)
                        run('setfacl','-m','u:'+account+':rwx',str(cache))
            try:
                activate(env,root,release,apps,{**conf,'verify_flight_pair':args.production and (args.abyss_live or conf.get('verify_flight_pair',False)) and (args.abyss_live or bool({'onda','abyss'} & set(apps)))})
            except Exception:
                record('activation-failed',generation=release.name)
                raise
        record('local-health-passed',generation=release.name)
        print('Release active:',release.name)
        for app in apps:
            print(app,conf['health'][app], 'healthy')
        if conf.get('managed_install') == 1:
            report={'release':release.name,'services':apps,'local_health':'passed',
                    'https_verified':bool(conf.get('public_routing_verified')),
                    'origins':conf.get('portal_build',{}).keys() and {
                      key:value for key,value in conf['portal_build'].items() if key.endswith('_ORIGIN')}}
            (root/'logs'/'latest-release.json').write_text(json.dumps(report,indent=2)+'\n')

if __name__=='__main__':
    main()
