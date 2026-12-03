"""First-time production host provisioning. Application builds run as the invoking user."""
import argparse
import datetime as dt
import fcntl
import getpass
import json
import os
from pathlib import Path
import pwd
import re
import secrets
import shutil
import socket
import subprocess as sp
import sys
import tempfile
from urllib.parse import urlsplit

from database import db_names, read_env, database_urls, sql
from nginx_install import HOSTS, install_nginx
from release import check_public, check

REPO=Path(__file__).resolve().parents[2]
ROOT=Path('/opt/sheety-universe')
APPS=list(HOSTS)
ENV='production'
ADMIN='tyrone.rosejr@gmail.com'
SYSTEMD=Path('/etc/systemd/system')

def run(*args, **kwargs):
    return sp.run(args,check=True,**kwargs)

def result(*args, **kwargs):
    return sp.check_output(args,text=True,**kwargs).strip()

def as_user(user,*args,**kwargs):
    return run('runuser','-u',user,'--',*args,**kwargs)

def private_write(path, text, owner=None):
    fd,name=tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd,'w') as stream: stream.write(text)
        if owner: os.chown(name,owner.pw_uid,owner.pw_gid)
        os.chmod(name,0o600)
        os.replace(name,path)
    finally:
        Path(name).unlink(missing_ok=True)

def root_file(path,text,mode=0o644):
    if path.is_symlink():raise ValueError('Refusing symlink '+str(path))
    if path.exists() and path.read_text()==text:
        os.chmod(path,mode)
        return
    fd,name=tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd,'w') as stream:stream.write(text)
        os.chmod(name,mode)
        os.replace(name,path)
    finally:Path(name).unlink(missing_ok=True)

def postgres_unit():
    for name in ['postgresql.service','postgresql-16.service']:
        state=sp.run(['systemctl','show','-p','LoadState','--value',name],capture_output=True,text=True)
        if state.returncode==0 and state.stdout.strip()=='loaded':
            return name
    raise ValueError('Local PostgreSQL 16 systemd service was not found')

def install_dependencies():
    packages={'git':'git','tar':'tar','unzip':'unzip','rsync':'rsync','setfacl':'acl',
              'curl':'curl','openssl':'openssl','psql':'postgresql16','pg_dump':'postgresql16',
              'nginx':'nginx','certbot':'certbot','visudo':'sudo','runuser':'util-linux'}
    missing=sorted({pkg for binary,pkg in packages.items() if not shutil.which(binary)})
    new_database_service=sp.run(['rpm','-q','postgresql16-server'],stdout=sp.DEVNULL,stderr=sp.DEVNULL).returncode!=0
    if new_database_service:
        missing+=['postgresql16-server']
    if not shutil.which('node') or not shutil.which('npm'):
        missing+=['nodejs22','nodejs22-npm']
    if missing:run('dnf','install','-y',*missing)
    for binary in [*packages,'node','npm','pg_restore','systemctl','useradd','ss']:
        if not shutil.which(binary):raise ValueError('Required tool unavailable: '+binary)
    node=Path(shutil.which('node')).resolve()
    if int(result(str(node),'--version').split('.')[0][1:])<22:raise ValueError('Node 22 or newer required')
    pgunit=postgres_unit()
    if new_database_service and not Path('/var/lib/pgsql/data/PG_VERSION').is_file() and not any(Path('/var/lib/pgsql').glob('*/data/PG_VERSION')):
        if sp.run(['systemctl','is-active','--quiet',pgunit]).returncode:
            # The distribution initializer refuses to overwrite an existing cluster.
            run('postgresql-setup','--initdb')
    return node

def dns_matches(host,ip):
    try: addresses={entry[4][0] for entry in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)}
    except socket.gaierror:return False
    return addresses=={ip}

def admin_sql(statement,capture=False):
    args=['runuser','-u','postgres','--','psql','-X','-w','-d','postgres','-v','ON_ERROR_STOP=1']
    if capture:args+=['-At']
    response=run(*args,input=statement,text=True,stdout=sp.PIPE if capture else sp.DEVNULL)
    return response.stdout.strip() if capture else None

def pg_setup(app, password, allow_existing):
    role,scratch=db_names(app)
    present=admin_sql(f"SELECT rolname FROM pg_roles WHERE rolname='{role}';",True)
    if present:
        if not allow_existing:raise ValueError('Database role already exists outside managed installation: '+role)
        flags=admin_sql(f"SELECT rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls FROM pg_roles WHERE rolname='{role}';",True)
        if flags!='f':raise ValueError('Managed database role has elevated permissions')
    else:
        if not re.fullmatch('[a-f0-9]{64}',password):raise ValueError('Invalid generated database password')
        admin_sql(f"SET password_encryption='scram-sha-256'; CREATE ROLE {role} LOGIN PASSWORD '{password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;")
    for db in [role,scratch]:
        owner=admin_sql(f"SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='{db}';",True)
        if owner and (owner!=role or not allow_existing):raise ValueError('Database ownership conflict: '+db)
        if not owner:admin_sql(f'CREATE DATABASE {db} OWNER {role};')
        admin_sql(f'REVOKE CONNECT ON DATABASE {db} FROM PUBLIC;')

def pg_hba():
    path=Path(admin_sql('SHOW hba_file;',True))
    original=path.read_text()
    start='# BEGIN SHEETY UNIVERSE DATABASE ACCESS'
    end='# END SHEETY UNIVERSE DATABASE ACCESS'
    entries=[start]
    for app in ['onda','cheat']:
        role,scratch=db_names(app)
        entries.append(f'host {role},{scratch} {role} 127.0.0.1/32 scram-sha-256')
        # Prevent these roles from connecting to other databases through permissive legacy rules.
        entries.extend([f'local all {role} reject',f'host all {role} 0.0.0.0/0 reject',f'host all {role} ::/0 reject'])
    entries.append(end)
    clean=re.sub(re.escape(start)+r'.*?'+re.escape(end)+r'\n?', '', original,flags=re.S)
    updated='\n'.join(entries)+'\n'+clean
    if original==updated:return
    path.write_text(updated)
    try:
        if admin_sql('SELECT count(*) FROM pg_hba_file_rules WHERE error IS NOT NULL;',True)!='0':
            raise ValueError('New PostgreSQL HBA failed validation')
        admin_sql('SELECT pg_reload_conf();')
    except BaseException:
        path.write_text(original);admin_sql('SELECT pg_reload_conf();');raise

def initialize(root,owner):
    root.mkdir(mode=0o750,parents=True,exist_ok=True)
    for path in [root,root/ENV,*(root/ENV/name for name in ['config','releases','backups','logs','data','data/cheat'])]:
        if path.is_symlink():raise ValueError('Unexpected symlink in managed directory')
        path.mkdir(mode=0o700,exist_ok=True)
        os.chown(path,owner.pw_uid,owner.pw_gid)
    return root/ENV

def env_configuration(root,owner):
    config=root/'config'
    google_id=google_secret=''
    # Reuse a complete pair already configured on either product, but never
    # replace a complete app-specific pair silently.
    saved_pairs=[]
    for app in ['onda','cheat']:
        existing=config/(app+'.env')
        if existing.exists():
            if existing.is_symlink() or existing.stat().st_mode&0o077:
                raise ValueError('Environment file must be private')
            saved=read_env(existing)
            if saved.get('GOOGLE_CLIENT_ID') and saved.get('GOOGLE_CLIENT_SECRET'):
                saved_pairs.append((saved['GOOGLE_CLIENT_ID'],saved['GOOGLE_CLIENT_SECRET']))
    if saved_pairs:
        google_id,google_secret=saved_pairs[0]
    elif sys.stdin.isatty():
        print('Optional Google sign-in setup. Press Enter to defer.')
        google_id=input('Google OAuth client ID: ').strip()
        if google_id:google_secret=getpass.getpass('Google OAuth client secret: ').strip()
        if not google_secret:google_id=''
        if google_id and not re.fullmatch(r'[A-Za-z0-9_.-]+\.apps\.googleusercontent\.com',google_id):raise ValueError('Invalid OAuth client ID')
        if google_secret and not re.fullmatch(r'[A-Za-z0-9_.-]+',google_secret):raise ValueError('Invalid OAuth client secret')
    for app in ['onda','cheat']:
        file=config/(app+'.env')
        if file.exists():
            if file.is_symlink() or file.stat().st_mode&0o077:raise ValueError('Environment file must be private')
            values=read_env(file)
            if google_id and not (values.get('GOOGLE_CLIENT_ID') and values.get('GOOGLE_CLIENT_SECRET')):
                values.update(GOOGLE_CLIENT_ID=google_id,GOOGLE_CLIENT_SECRET=google_secret)
                if app=='onda':values['ONDAPULSE_REQUIRE_LOGIN']='1'
                private_write(file,''.join(f'{key}={value}\n' for key,value in values.items()),owner)
            continue
        role,_=db_names(app)
        url=f'postgresql://{role}:{secrets.token_hex(32)}@127.0.0.1:5432/{role}'
        values={'DATABASE_URL':url,'GOOGLE_CLIENT_ID':google_id,'GOOGLE_CLIENT_SECRET':google_secret}
        if app=='onda':
            values.update(ONDAPULSE_SESSION_SECRET=secrets.token_hex(32),
                          ONDAPULSE_PUBLIC_ORIGIN='https://onda.sheethole.net',
                          ONDAPULSE_ADMIN_EMAILS=ADMIN,ONDAPULSE_REQUIRE_LOGIN='1' if google_id else '0',
                          ONDAPULSE_MARKET_HOURS_ONLY='1',ONDAPULSE_MONTHLY_BUDGET_USD='100',
                          AI_MONTHLY_BUDGET_USD='5',ONDAPULSE_OPENAI_MONTHLY_REQUESTS='500',
                          ONDAPULSE_SCANNERS_ENABLED='0')
        else:
            values.update(AUTH_SECRET=secrets.token_hex(32),ADMIN_EMAIL_WHITELIST=ADMIN,
                          GOOGLE_REDIRECT_URI='https://cheat.sheethole.net/api/auth/google/callback',
                          NEXT_PUBLIC_APP_URL='https://cheat.sheethole.net',PAYPAL_ENV='sandbox',
                          SWEEPSTAKES_PUBLIC_ENABLED='false')
        private_write(file,''.join(f'{key}={value}\n' for key,value in values.items()),owner)

def ensure_services(rendered,node,owner):
    units=[]
    for app in APPS:
        account='sheety-production-'+app
        try:user=pwd.getpwnam(account)
        except KeyError:
            run('useradd','--system','--no-create-home','--home-dir','/nonexistent','--shell','/sbin/nologin',account)
            user=pwd.getpwnam(account)
        if user.pw_uid==0:raise ValueError('Service account cannot be root')
        as_user(account,str(node),'--version',stdout=sp.DEVNULL)
        units.append(account+'.service')
    for job in ['full','intraday','crypto']:
        units.extend([f'sheety-production-scan-{job}.service',f'sheety-production-scan-{job}.timer'])
    for name in units:
        target=SYSTEMD/name
        text=(rendered/name).read_text()
        if target.exists() and target.read_text()!=text and not target.read_text().startswith('# SheeTy managed\n'):
            raise ValueError('Pre-existing unmanaged unit differs: '+name)
        root_file(target,'# SheeTy managed\n'+text)
    run('systemctl','daemon-reload')
    systemctl=str(Path(shutil.which('systemctl')).resolve())
    permitted=[f'{systemctl} {action} {name}' for name in units for action in ['restart','stop']]
    sudoers=f'{owner.pw_name} ALL=(root) NOPASSWD: '+', '.join(permitted)+'\n'
    with tempfile.TemporaryDirectory() as temp:
        file=Path(temp)/'sudoers'
        file.write_text(sudoers)
        run('visudo','-cf',str(file))
        root_file(Path('/etc/sudoers.d/90-sheety-universe'),sudoers,0o440)

def renewal():
    hook=Path('/etc/letsencrypt/renewal-hooks/deploy/90-sheety-nginx-reload')
    hook.parent.mkdir(parents=True,exist_ok=True)
    root_file(hook,'#!/bin/sh\nnginx -t && systemctl reload nginx\n',0o755)
    timers=result('systemctl','list-timers','--all','--no-pager')
    for name in set(re.findall(r'(?:certbot[^\s]*|sheety-certbot-renew)\.timer',timers)):
        if sp.run(['systemctl','is-active','--quiet',name]).returncode==0:return
        run('systemctl','enable','--now',name);return
    # Existing cron-based renewal is also acceptable.
    for path in [Path('/etc/crontab'),*Path('/etc/cron.d').glob('*'),*Path('/etc/cron.daily').glob('*')]:
        if path.is_file() and re.search(r'certbot[^\n]*renew',path.read_text(errors='ignore')):
            if sp.run(['systemctl','is-active','--quiet','crond']).returncode:
                run('systemctl','enable','--now','crond')
            return
    for name in ['certbot-renew.timer','certbot.timer']:
        if result('systemctl','show','-p','LoadState','--value',name)!='not-found':
            run('systemctl','enable','--now',name);return
    root_file(SYSTEMD/'sheety-certbot-renew.service','[Service]\nType=oneshot\nExecStart='+shutil.which('certbot')+' renew --quiet\n')
    root_file(SYSTEMD/'sheety-certbot-renew.timer','[Timer]\nOnCalendar=*-*-* 03,15:00:00\nRandomizedDelaySec=1800\nPersistent=true\n[Install]\nWantedBy=timers.target\n')
    run('systemctl','daemon-reload');run('systemctl','enable','--now','sheety-certbot-renew.timer')

def legacy_key(args,owner):
    return {'owner':owner.pw_name,'name':args.legacy_pm2_name,'path':args.legacy_dir}

def legacy_marker():
    return Path('/var/lib/sheety-universe/legacy-retired.json')

def legacy_preflight(args,owner):
    if not args.fresh_install:
        if args.legacy_dir or args.legacy_pm2_name:
            raise ValueError('Legacy targets require --fresh-install')
        return
    if not args.legacy_pm2_name or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]*',args.legacy_pm2_name) or args.legacy_pm2_name=='all' or not args.legacy_dir:
        raise ValueError('Fresh install requires the exact legacy PM2 name and absolute app directory')
    if legacy_marker().is_file() and json.loads(legacy_marker().read_text())==legacy_key(args,owner):
        return
    processes=json.loads(result('runuser','-u',owner.pw_name,'--','pm2','jlist'))
    matching=[p for p in processes if p.get('name')==args.legacy_pm2_name]
    if len(matching)!=1:raise ValueError('Expected one exact legacy PM2 application')
    path=Path(args.legacy_dir)
    source=path.resolve(strict=True)
    cwd=Path(matching[0]['pm2_env']['pm_cwd']).resolve()
    allowed=[Path('/var/www'),Path('/opt'),Path(owner.pw_dir)]
    if not path.is_absolute() or path.is_symlink() or not source.is_dir() or source!=cwd or source in [REPO,ROOT] or source in REPO.parents or source in ROOT.parents or ROOT in source.parents or REPO in source.parents or not any(parent in source.parents for parent in allowed):
        raise ValueError('Legacy directory must exactly match the named PM2 app working directory and be separate from this checkout')
    for process in processes:
        if process.get('name')!=args.legacy_pm2_name:
            other=Path(process['pm2_env']['pm_cwd']).resolve()
            if other==source or source in other.parents:
                raise ValueError('Another PM2 application uses the requested legacy directory')

def retire_legacy(args,owner):
    if not args.fresh_install:return
    marker=legacy_marker()
    if marker.is_file() and json.loads(marker.read_text())==legacy_key(args,owner):return
    legacy_preflight(args,owner)
    source=Path(args.legacy_dir).resolve(strict=True)
    # Both operations are limited to the explicitly named legacy target.
    as_user(owner.pw_name,'pm2','delete',args.legacy_pm2_name)
    as_user(owner.pw_name,'pm2','save','--force')
    archive=ROOT/'retired-legacy'
    archive.mkdir(mode=0o700,exist_ok=True)
    dest=archive/(source.name+'-'+dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%SZ'))
    shutil.move(str(source),str(dest))
    marker.parent.mkdir(mode=0o755,parents=True,exist_ok=True)
    private_write(marker,json.dumps(legacy_key(args,owner)))
    print('Legacy directory retired:',source,'->',dest)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--install',action='store_true',required=True)
    parser.add_argument('--production',action='store_true',required=True)
    parser.add_argument('--all',action='store_true',required=True)
    parser.add_argument('--approve-production',action='store_true',required=True)
    parser.add_argument('--fresh-install',action='store_true')
    parser.add_argument('--legacy-pm2-name')
    parser.add_argument('--legacy-dir')
    parser.add_argument('--deploy-user',default=os.environ.get('SUDO_USER') or 'ec2-user')
    parser.add_argument('--public-ip',default='52.55.247.4')
    parser.add_argument('--certificate-email',default=ADMIN)
    parser.add_argument('--enable-market-scans',action='store_true',help='Enable after market provider credentials and usage rights are configured')
    args=parser.parse_args()
    if os.getuid()!=0:parser.error('Run the first installation with sudo')
    with open('/var/lock/sheety-universe-install.lock','a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        provision(args)

def provision(args):
    owner=pwd.getpwnam(args.deploy_user)
    if owner.pw_uid==0:parser.error('A non-root deployment account is required')
    os.umask(0o077)
    if shutil.disk_usage(ROOT.parent).free<5*1024**3:raise ValueError('At least 5 GiB free disk required for source builds and rollback')
    missing=[host for host in HOSTS.values() if not dns_matches(host,args.public_ip)]
    if missing:raise ValueError('DNS must resolve to '+args.public_ip+': '+', '.join(missing))
    apex=dns_matches('sheethole.net',args.public_ip)
    node=install_dependencies()
    if not (ROOT/ENV/'current').is_symlink():
        sockets=result('ss','-ltnH')
        for line in sockets.splitlines():
            fields=line.split()
            if len(fields)>3 and fields[3].rsplit(':',1)[-1] in {'4320','4321','4322','4323'}:
                raise ValueError('A production application port is already occupied: '+fields[3])
    run('systemctl','start','nginx')
    pgunit=postgres_unit()
    if sp.run(['runuser','-u','postgres','--','psql','-X','-w','-d','postgres','-c','SELECT 1'],stdout=sp.DEVNULL,stderr=sp.DEVNULL).returncode:
        run('systemctl','start',pgunit)
        admin_sql('SELECT 1;')
    legacy_preflight(args,owner)
    root=initialize(ROOT,owner)
    confpath=root/'config/deployment.json'
    if confpath.is_file() and json.loads(confpath.read_text()).get('managed_install')!=1 and not (root/'current').exists():
        # A previous preflight may have left a manual example configuration.
        # Preserve that directory privately and provision the dedicated databases.
        archive=root/'backups'/('pre-install-config-'+dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))
        (root/'config').rename(archive)
        (root/'config').mkdir(mode=0o700)
        os.chown(root/'config',owner.pw_uid,owner.pw_gid)
    if confpath.exists():
        conf=json.loads(confpath.read_text())
        if conf.get('managed_install')!=1:raise ValueError('Existing unmanaged deployment configuration requires a distinct migration review')
        if conf.get('deploy_user',owner.pw_name)!=owner.pw_name:raise ValueError('Use the original deployment account')
        expected=json.loads((REPO/'deploy/universe/deployment.production.example.json').read_text())
        for key,value in expected['portal_build'].items():
            if conf.get('portal_build',{}).get(key)!=value:raise ValueError('Managed production launch URL differs: '+key)
    else:
        # Detect collisions before recording ownership of these names.
        for app in ['onda','cheat']:
            role,scratch=db_names(app)
            if admin_sql(f"SELECT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='{role}') OR EXISTS(SELECT 1 FROM pg_database WHERE datname IN ('{role}','{scratch}'));",True)!='f':
                raise ValueError('Existing unowned database name or role: '+role)
        conf=json.loads((REPO/'deploy/universe/deployment.production.example.json').read_text())
        conf['managed_install']=1
        conf['deploy_user']=owner.pw_name
        private_write(confpath,json.dumps(conf,indent=2)+'\n',owner)
    env_configuration(root,owner)
    for app in ['onda','cheat']:
        live,_=database_urls(root,app)
        pg_setup(app,urlsplit(live).password,True)
    pg_hba()
    for app in ['onda','cheat']:
        for url in database_urls(root,app):
            for attempt in range(10):
                try:sql(url,'SELECT 1;');break
                except sp.CalledProcessError:
                    if attempt==9:raise
                    import time
                    time.sleep(1)
    with tempfile.TemporaryDirectory() as temp:
        rendered=Path(temp)/'rendered'
        run('python3',str(REPO/'deploy/universe/render-host.py'),'production',str(rendered),
            env={**os.environ,'UNIVERSE_ROOT':str(ROOT),'SERVICE_NODE':str(node)})
        ensure_services(rendered,node,owner)
        # Build and activate as the existing non-root account, preserving its
        # authenticated git access and npm cache.
        as_user(owner.pw_name,'env','UNIVERSE_ROOT='+str(ROOT),'NEXT_TELEMETRY_DISABLED=1',
                'SHEETY_SKIP_SELF_UPDATE=1','bash',str(REPO/'deploy-all.sh'),'--production','--all','--approve-production',cwd=REPO)
        for app in APPS:check(app,conf)
        def verify():
            for app in APPS:check_public(app,conf)
            renewal()
        backup=Path('/var/lib/sheety-universe/nginx-backups')/dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
        install_nginx(rendered,backup,args.certificate_email,verify,apex)
    runtime=read_env(root/'config/onda.env')
    scanners_requested=args.enable_market_scans or runtime.get('ONDAPULSE_SCANNERS_ENABLED')=='1'
    scanners_enabled=scanners_requested and all(runtime.get(key) for key in ['ALPACA_KEY_ID','ALPACA_SECRET_KEY','SEC_USER_AGENT'])
    if scanners_enabled:
        runtime['ONDAPULSE_SCANNERS_ENABLED']='1'
        private_write(root/'config'/'onda.env',''.join(f'{key}={value}\n' for key,value in runtime.items()),owner)
        for job in ['full','intraday','crypto']:
            run('systemctl','enable','--now',f'sheety-production-scan-{job}.timer')
    else:
        for job in ['full','intraday','crypto']:
            run('systemctl','disable','--now',f'sheety-production-scan-{job}.timer')
        if scanners_requested:print('Market timers remain disabled: provider credentials missing')
    conf['public_routing_verified']=True
    private_write(confpath,json.dumps(conf,indent=2)+'\n',owner)
    run('systemctl','enable','nginx')
    run('systemctl','enable',pgunit)
    for app in APPS:run('systemctl','enable','sheety-production-'+app+'.service')
    retire_legacy(args,owner)
    login_configured=bool(runtime.get('GOOGLE_CLIENT_ID') and runtime.get('GOOGLE_CLIENT_SECRET'))
    print('Google credentials configured:',login_configured)
    print('Market timers enabled:',scanners_enabled)
    print('SheeTy Universe production deployment verified')
    for app,host in HOSTS.items():print(app,'https://'+host,'healthy')
    print('Market providers, AI, payments, shared identity and competitive rewards remain conditional on configured integrations.')
    report={'status':'https-verified','origins':{app:'https://'+host for app,host in HOSTS.items()},
            'legacy_retired':args.fresh_install,'release':(root/'current').resolve().name,
            'shared_identity':'pending','live_billing':'disabled by default','google_credentials_configured':login_configured,'market_timers_configured':scanners_enabled}
    private_write(root/'logs'/'installation.json',json.dumps(report,indent=2)+'\n',owner)

if __name__=='__main__':
    try:main()
    except (ValueError,sp.CalledProcessError,OSError) as error:
        # Avoid displaying command arguments that may include credentials.
        if isinstance(error,sp.CalledProcessError):
            print('Installation stopped:',Path(error.cmd[0]).name,'exited',error.returncode,file=sys.stderr)
        else:
            print('Installation stopped:',str(error) if isinstance(error,ValueError) else type(error).__name__,file=sys.stderr)
        sys.exit(1)
