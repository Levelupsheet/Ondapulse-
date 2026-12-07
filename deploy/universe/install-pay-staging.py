"""Provision ONLY the private portal/Onda PayPal staging environment."""
import argparse
import getpass
import fcntl
import json
import os
from pathlib import Path
import pwd
import re
import secrets
import shutil
import subprocess as sp
import tempfile
from urllib.parse import urlsplit

from install import admin_sql, as_user, dns_matches, private_write, root_file, run
from database import db_names, read_env, database_urls, sql
from nginx_install import cert_for, http_server, validate_nginx, nginx_files, WEBROOT

REPO=Path(__file__).resolve().parents[2]
ROOT=Path('/opt/sheety-universe/staging')
HOSTS={'portal':'www-staging.sheethole.net','onda':'onda-staging.sheethole.net'}
DEST=Path('/etc/nginx/conf.d/01-sheety-pay-staging.conf')
AUTH=Path('/etc/nginx/sheety-staging.htpasswd')
MARKER='# SheeTy Pay staging only'

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--public-ip',required=True)
    parser.add_argument('--deploy-user',default=os.environ.get('SUDO_USER') or 'ec2-user')
    parser.add_argument('--certificate-email',required=True)
    args=parser.parse_args()
    if os.getuid()!=0:parser.error('Run using sudo')
    owner=pwd.getpwnam(args.deploy_user)
    if owner.pw_uid==0:raise ValueError('Non-root deploy user required')
    if not all(dns_matches(host,args.public_ip) for host in HOSTS.values()):
        raise ValueError('Both staging DNS records must resolve exclusively to the supplied public IPv4 address')
    os.umask(0o077)
    if shutil.disk_usage(ROOT.parent).free<5*1024**3:raise ValueError('At least 5 GiB free required')
    # No staging config or staging DB may be adopted from an unknown owner.
    confpath=ROOT/'config/deployment.json'
    if ROOT.is_symlink() or (ROOT.exists() and not confpath.is_file()):raise ValueError('Existing unmanaged staging root; review before continuing')
    if confpath.is_file() and json.loads(confpath.read_text()).get('pay_staging_install')!=1:raise ValueError('Existing unmanaged staging config')
    for path in [DEST,AUTH]:
        if path.is_symlink():raise ValueError('Unexpected staging symlink')
    if DEST.exists() and not DEST.read_text().startswith(MARKER):raise ValueError('Existing unmanaged staging Nginx configuration')
    for path in nginx_files():
        if path!=DEST and re.search(r'^[ \t]*server_name[^;]*(?:www|onda)-staging\.sheethole\.net',path.read_text(),re.M):raise ValueError('Existing staging host found outside managed file')
    role,scratch=db_names('onda','staging')
    if not confpath.exists():
        if admin_sql(f"SELECT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='{role}') OR EXISTS(SELECT 1 FROM pg_database WHERE datname IN ('{role}','{scratch}'));",True)!='f':raise ValueError('Unowned staging database exists')
        if AUTH.exists():raise ValueError('Unowned staging HTTP auth file exists')
    prod=read_env(ROOT.parent/'production/config/onda.env')
    if not (prod.get('GOOGLE_CLIENT_ID') and prod.get('GOOGLE_CLIENT_SECRET')):raise ValueError('Production Google client pair not configured')
    for p in [ROOT,*(ROOT/n for n in ['config','releases','backups','logs'])]:
        if p.is_symlink():raise ValueError('Unexpected staging directory symlink')
        p.mkdir(mode=0o700,exist_ok=True);os.chown(p,owner.pw_uid,owner.pw_gid)
    # Copy only the existing Google client pair, never database URLs or shared ledger secrets.
    envfile=ROOT/'config/onda.env'
    if not envfile.exists():
        client,secret=prod.get('GOOGLE_CLIENT_ID'),prod.get('GOOGLE_CLIENT_SECRET')
        if not client or not secret:raise ValueError('Production Google client pair not configured')
        values={'DATABASE_URL':f'postgresql://{role}:{secrets.token_hex(32)}@127.0.0.1:5432/{role}',
                'GOOGLE_CLIENT_ID':client,'GOOGLE_CLIENT_SECRET':secret,'ONDAPULSE_SESSION_SECRET':secrets.token_hex(32),
                'ONDAPULSE_PUBLIC_ORIGIN':'https://'+HOSTS['onda'],'ONDAPULSE_REQUIRE_LOGIN':'1',
                'ONDAPULSE_SCANNERS_ENABLED':'0','SHEET_PAY_STAGING':'1','SHEET_PAY_STAGING_BRIDGE_TOKEN':secrets.token_hex(32)}
        private_write(envfile,''.join(f'{k}={v}\n' for k,v in values.items()),owner)
    conf={'managed_install':1,'pay_staging_install':1,'deploy_user':owner.pw_name,
          'portal_build':{'PORTAL_ORIGIN':'https://'+HOSTS['portal'],'ONDA_LAUNCH_ORIGIN':'https://'+HOSTS['onda'],
                         'EDUCATION_ORIGIN':'https://cheat-staging.sheethole.net','ABYSS_LAUNCH_ORIGIN':'https://abyss-staging.sheethole.net'},
          'health':{'portal':'http://127.0.0.1:4310/','onda':'http://127.0.0.1:4311/api/health'}}
    private_write(confpath,json.dumps(conf,indent=2)+'\n',owner)
    live,restore=database_urls(ROOT,'onda')
    password=urlsplit(live).password
    if not re.fullmatch('[a-f0-9]{64}',password):raise ValueError('Invalid staging database password')
    if not admin_sql(f"SELECT rolname FROM pg_roles WHERE rolname='{role}';",True):
        admin_sql(f"SET password_encryption='scram-sha-256'; CREATE ROLE {role} LOGIN PASSWORD '{password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;")
    if admin_sql(f"SELECT rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls FROM pg_roles WHERE rolname='{role}';",True)!='f':raise ValueError('Staging role privileges unsafe')
    for name in [role,scratch]:
        dbowner=admin_sql(f"SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='{name}';",True)
        if dbowner and dbowner!=role:raise ValueError('Staging DB owner mismatch')
        if not dbowner:admin_sql(f'CREATE DATABASE {name} OWNER {role};')
        admin_sql(f'REVOKE CONNECT ON DATABASE {name} FROM PUBLIC;')
    # Separate marker survives production installer rewriting its own HBA block.
    hba=Path(admin_sql('SHOW hba_file;',True));old=hba.read_text()
    start='# BEGIN SHEETY PAY STAGING';end='# END SHEETY PAY STAGING'
    block=f'{start}\nhost {role},{scratch} {role} 127.0.0.1/32 scram-sha-256\nlocal all {role} reject\nhost all {role} 0.0.0.0/0 reject\nhost all {role} ::/0 reject\n{end}\n'
    updated=block+re.sub(re.escape(start)+r'.*?'+re.escape(end)+r'\n?', '',old,flags=re.S)
    if updated!=old:
        hba.write_text(updated)
        try:
            if admin_sql('SELECT count(*) FROM pg_hba_file_rules WHERE error IS NOT NULL;',True)!='0':raise ValueError('Staging HBA invalid')
            admin_sql('SELECT pg_reload_conf();')
        except BaseException:
            hba.write_text(old);admin_sql('SELECT pg_reload_conf();');raise
    for url in [live,restore]:sql(url,'SELECT 1;')
    with tempfile.TemporaryDirectory() as temp:
        rendered=Path(temp)/'rendered'
        run('python3',str(REPO/'deploy/universe/render-host.py'),'staging',str(rendered),env={**os.environ,'UNIVERSE_ROOT':str(ROOT.parent)})
        units=[]
        for app in HOSTS:
            account='sheety-staging-'+app
            try:user=pwd.getpwnam(account)
            except KeyError:
                run('useradd','--system','--no-create-home','--home-dir','/nonexistent','--shell','/sbin/nologin',account);user=pwd.getpwnam(account)
            if user.pw_uid in (0,owner.pw_uid):raise ValueError('Invalid staging runtime user')
            name=account+'.service';target=Path('/etc/systemd/system')/name
            if target.exists() and not target.read_text().startswith('# SheeTy managed staging\n'):raise ValueError('Unmanaged staging service')
            root_file(target,'# SheeTy managed staging\n'+(rendered/name).read_text());units.append(name)
        run('systemctl','daemon-reload')
        systemctl=str(Path(shutil.which('systemctl')).resolve())
        sudoers=f'{owner.pw_name} ALL=(root) NOPASSWD: '+', '.join(f'{systemctl} {a} {n}' for n in units for a in ['restart','stop'])+'\n'
        candidate=Path(temp)/'sudoers';candidate.write_text(sudoers);run('visudo','-cf',str(candidate))
        root_file(Path('/etc/sudoers.d/91-sheety-pay-staging'),sudoers,0o440)
        # Build separately; no CheaTSheeT or Abyss services, timers or shared ledger.
        for app in ['onda','portal']:
            as_user(owner.pw_name,'env','UNIVERSE_ROOT='+str(ROOT.parent),'bash',str(REPO/'deploy-all.sh'),'--staging','--'+app,cwd=REPO)
        if not AUTH.exists():
            password=getpass.getpass('Choose private staging HTTP password (12+ chars): ')
            if len(password)<12:raise ValueError('Staging password too short')
            hashed=sp.check_output(['openssl','passwd','-apr1','-stdin'],input=password+'\n',text=True).strip()
            root_file(AUTH,'staging:'+hashed+'\n',0o644)
        for path in [WEBROOT,WEBROOT/'.well-known',WEBROOT/'.well-known/acme-challenge']:
            if path.is_symlink():raise ValueError('Unsafe ACME webroot')
            path.mkdir(mode=0o755,parents=True,exist_ok=True)
        before=DEST.read_text() if DEST.exists() else None
        try:
            certs={h:cert_for(h) for h in HOSTS.values()}
            if not all(certs.values()):
                root_file(DEST,MARKER+'\n'+''.join(http_server(h,False) for h in HOSTS.values()))
                validate_nginx();run('systemctl','reload','nginx')
                for h,c in certs.items():
                    if not c:run('certbot','certonly','--webroot','-w',str(WEBROOT),'-d',h,'--non-interactive','--agree-tos','--email',args.certificate_email,'--keep-until-expiring');certs[h]=cert_for(h)
            text=MARKER+'\n'
            for app,h in HOSTS.items():
                if not certs[h]:raise ValueError('Staging TLS certificate unavailable')
                vhost=(rendered/f'sheety-staging-{app}.conf').read_text().replace('/etc/letsencrypt/live/'+h+'/',str(certs[h])+'/')
                if app=='onda':
                    # Browser CORS preflight cannot carry HTTP Basic credentials. The
                    # payment route itself enforces exact Origin and verified session.
                    location='''    location ^~ /api/auth/sheet/pay/ {
        auth_basic off;
        limit_req zone=su_staging_onda burst=10 nodelay;
        proxy_pass http://127.0.0.1:4311;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        client_max_body_size 4k;
    }
'''
                    vhost=vhost.replace('    location / {',location+'    location / {',1)
                text+=http_server(h,True)+vhost
            root_file(DEST,text);validate_nginx();run('systemctl','reload','nginx')
            if DEST not in nginx_files():raise ValueError('Staging Nginx file not included')
        except BaseException:
            if before is None:DEST.unlink(missing_ok=True)
            else:root_file(DEST,before)
            validate_nginx();run('systemctl','reload','nginx');raise
    print('Staging portal and Onda installed; production untouched. HTTP username: staging')
    print('Add staging Google OAuth redirect URI, then start the isolated sandbox service with the staging bridge secret.')

if __name__=='__main__':
    try:
        with open('/var/lock/sheety-pay-staging-install.lock','a') as lock:
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
            main()
    except (ValueError,OSError,sp.CalledProcessError) as e:
        raise SystemExit('Staging setup stopped: '+(str(e) if isinstance(e,ValueError) else type(e).__name__))
