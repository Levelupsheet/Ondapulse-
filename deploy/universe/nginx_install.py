"""Managed production vhosts, certificate reuse and reversible Nginx cutover."""
import contextlib
import os
from pathlib import Path
import re
import shutil
import subprocess as sp
import tempfile

HOSTS = {'portal':'www.sheethole.net','onda':'onda.sheethole.net',
         'cheat':'cheat.sheethole.net','abyss':'abyss.sheethole.net'}
WEBROOT = Path('/var/lib/sheety-universe/acme')
DEST = Path('/etc/nginx/conf.d/00-sheety-universe.conf')

def command(*args, **kwargs):
    return sp.run(args,check=True,**kwargs)

# Tokenize the syntax needed for finding complete server blocks, respecting quoted
# braces and comments. Only exclusively managed virtual hosts may be replaced.
TOKEN = re.compile(r'#[^\n]*|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|[{};]|[^\s{};#]+')

def retire_servers(data, names):
    tokens=[t for t in TOKEN.finditer(data) if not t.group().startswith('#')]
    ranges=[]
    i=0
    while i<len(tokens)-1:
        if tokens[i].group()!='server' or tokens[i+1].group()!='{':
            i+=1
            continue
        start=i
        depth=1
        i+=2
        server_names=[]
        while i<len(tokens) and depth:
            word=tokens[i].group()
            if depth==1 and word=='server_name':
                j=i+1
                while j<len(tokens) and tokens[j].group()!=';':
                    server_names.append(tokens[j].group().strip('"\''))
                    j+=1
            if word=='{': depth+=1
            if word=='}': depth-=1
            i+=1
        if depth: raise ValueError('Unbalanced Nginx server block')
        if set(server_names)&names:
            if not set(server_names)<=names:
                raise ValueError('A virtual host also contains unrelated domain names')
            ranges.append((tokens[start].start(),tokens[i-1].end()))
    for first,last in reversed(ranges):
        data=data[:first]+data[last:]
    return data

def cert_for(host, directory=Path('/etc/letsencrypt/live')):
    for fullchain in sorted(directory.glob('*/fullchain.pem')):
        key=fullchain.parent/'privkey.pem'
        if not key.is_file(): continue
        valid=sp.run(['openssl','x509','-in',str(fullchain),'-noout','-checkend','86400'],stdout=sp.DEVNULL,stderr=sp.DEVNULL)
        if valid.returncode: continue
        matching=sp.run(['openssl','x509','-in',str(fullchain),'-noout','-checkhost',host],capture_output=True,text=True)
        if matching.returncode==0 and 'does match certificate' in matching.stdout:
            return fullchain.parent
    return None

def http_server(host, redirect):
    action='return 301 https://'+host+'$request_uri;' if redirect else 'return 503;'
    return f'''server {{
    listen 80;
    server_name {host};
    location ^~ /.well-known/acme-challenge/ {{ root {WEBROOT}; try_files $uri =404; }}
    location / {{ {action} }}
}}
'''

def render(certificates, redirect, rendered, apex=False):
    text='## Managed by SheeTy Universe installer\n'
    for app,host in HOSTS.items():
        text+=http_server(host,redirect)
        if redirect:
            source=(rendered/f'sheety-production-{app}.conf').read_text()
            source=source.replace('/etc/letsencrypt/live/'+host+'/',str(certificates[host])+'/')
            text+=source
    if apex:
        host='sheethole.net'
        text+=http_server(host,redirect)
        if redirect:
            cert=certificates[host]
            text+=f"""server {{
    listen 443 ssl;
    server_name {host};
    ssl_certificate {cert}/fullchain.pem;
    ssl_certificate_key {cert}/privkey.pem;
    return 301 https://www.sheethole.net$request_uri;
}}
"""
    return text

def nginx_files():
    dump=sp.check_output(['nginx','-T'],text=True,stderr=sp.DEVNULL)
    return [Path(name) for name in re.findall(r'^# configuration file (/.+):$',dump,re.M)]

@contextlib.contextmanager
def reversible_cutover(backup_dir, apex=False):
    originals={}
    if DEST.is_symlink():
        raise ValueError('Managed Nginx destination must be a regular file')
    paths=nginx_files()
    if DEST.exists() and DEST not in paths: raise ValueError('Existing managed vhost is outside Nginx include configuration')
    for path in paths:
        if path==DEST: continue
        data=path.read_text()
        # An apex-only vhost is preserved; a shared apex/www host is taken over
        # only when the caller explicitly manages the apex as part of this site.
        updated=retire_servers(data,set(HOSTS.values())|({'sheethole.net'} if apex else set()))
        if updated!=data: originals[path]=(data,updated)
    prior=DEST.read_text() if DEST.exists() else None
    backup_dir.mkdir(mode=0o700,parents=True,exist_ok=True)
    for index,(path,(data,_)) in enumerate(originals.items()):
        (backup_dir/(str(index)+'.conf')).write_text(data)
        with (backup_dir/'paths.txt').open('a') as stream:stream.write(str(index)+'.conf '+str(path)+'\n')
    if prior is not None:(backup_dir/'managed.conf').write_text(prior)
    try:
        for path,(_,updated) in originals.items():path.write_text(updated)
        yield
    except BaseException:
        for path,(data,_) in originals.items():path.write_text(data)
        if prior is None:DEST.unlink(missing_ok=True)
        else:DEST.write_text(prior)
        command('nginx','-t')
        command('systemctl','reload','nginx')
        raise

def validate_nginx():
    result=sp.run(['nginx','-t'],capture_output=True,text=True,check=True)
    if 'conflicting server name' in result.stderr:
        raise ValueError('Duplicate Nginx host configuration detected; previous routing restored')

def install_nginx(rendered, backup_dir, email, verify, apex=False):
    for path in [WEBROOT.parent,WEBROOT,WEBROOT/'.well-known',WEBROOT/'.well-known/acme-challenge']:
        if path.is_symlink():raise ValueError('Unexpected symlink in ACME webroot')
        path.mkdir(mode=0o755,parents=True,exist_ok=True)
        os.chmod(path,0o755)
    certificates={host:cert_for(host) for host in [*HOSTS.values(), *(['sheethole.net'] if apex else [])]}
    missing=[host for host,cert in certificates.items() if cert is None]
    with reversible_cutover(backup_dir,apex):
        if missing:
            DEST.write_text(render(certificates,False,rendered,apex))
            validate_nginx()
            command('systemctl','reload','nginx')
            for host in missing:
                # Request only the host which needs a certificate.
                command('certbot','certonly','--webroot','-w',str(WEBROOT),'-d',host,
                        '--non-interactive','--agree-tos','--email',email,'--keep-until-expiring')
                certificates[host]=cert_for(host)
                if certificates[host] is None:raise ValueError('Certificate missing after issuance for '+host)
        DEST.write_text(render(certificates,True,rendered,apex))
        validate_nginx()
        if DEST not in nginx_files():raise ValueError('Managed Nginx configuration is not included')
        command('systemctl','reload','nginx')
        # Rehearse renewal only for the certificate lineages used by this site.
        for cert in sorted(set(certificates.values())):
            command('certbot','renew','--dry-run','--cert-name',cert.name)
        verify()
