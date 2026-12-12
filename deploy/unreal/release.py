"""Create full or differential LinuxServer releases, or manage one EC2 expedition."""
import argparse, hashlib, ipaddress, json, os, platform, re, shutil, subprocess
import sys, tempfile, time, urllib.request, zipfile
from pathlib import Path

ROOT = Path('/opt/abyss-ascension/unreal')
UNIT = 'abyss-unreal.service'
SERVICE = Path('/etc/systemd/system') / UNIT
ENV = Path('/etc/abyss-unreal.env')
MM = Path('/opt/sheety-universe/production/config/abyss-mm.env')
GAME = 'SheeTyAbyssAscension'
BINARY = GAME + '/Binaries/Linux/' + GAME + 'Server-Linux-Shipping'
ENTRY = GAME + 'Server.sh'
HERE = Path(__file__).resolve().parent

def require(ok, msg):
    if not ok:
        raise ValueError(msg)

def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024*1024), b''):
            h.update(chunk)
    return h.hexdigest()

def valid_name(name):
    require(name and not re.search(r'[\\:\x00-\x1f]', name) and
            all(p not in ('', '.', '..') for p in name.split('/')), 'Unsafe release path')
    require(name.split('/')[0] not in ('.manifest', '.complete'), 'Reserved path')

def identity(files):
    return hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()

def validate(files):
    require(isinstance(files,dict) and ENTRY in files and BINARY in files,
            'Expected a packaged Linux Shipping dedicated server, including '+BINARY)
    require(any(n.startswith(GAME+'/Content/Paks/') and n.endswith(('.pak','.utoc')) for n in files),
            'Missing cooked game content')
    for name,value in files.items():
        valid_name(name)
        require(re.fullmatch('[0-9a-f]{64}',value), 'Invalid file hash')

def check_elf(path):
    with path.open('rb') as f:
        h=f.read(20)
    require(h[:6]==b'\x7fELF\x02\x01' and h[18:20]==b'\x3e\x00','Expected Linux x86_64 ELF')

def pack(source, out, base=None):
    require(source.is_dir() and source.resolve() not in out.resolve().parents,'Invalid source or output')
    files={}
    for p in source.rglob('*'):
        require(not p.is_symlink(),'Use a self-contained staged build without symlinks')
        if p.is_file():
            n=p.relative_to(source).as_posix()
            require(not n.endswith(('.env','.pdb','.debug','.pem','.key')) and
                    not n.startswith(('.git/',GAME+'/Saved/')), 'Exclude private or debug file '+n)
            files[n]=digest(p)
    validate(files)
    check_elf(source/BINARY)
    old={}
    if base:
        with zipfile.ZipFile(base) as z:
            old=json.loads(z.read('manifest.json'))['files']
            validate(old)
    require(files!=old,'No changed files')
    with zipfile.ZipFile(out,'x',allowZip64=True) as z:
        z.writestr('manifest.json',json.dumps(dict(files=files,base=identity(old) if old else None)))
        for name,value in files.items():
            if old.get(name)!=value:
                z.write(source/name,'payload/'+name)
    print('Release',identity(files),'SHA256',digest(out))

def verify(folder):
    files=json.loads((folder/'.manifest').read_text())
    validate(files)
    require(identity(files)==folder.name,'Invalid release identity')
    for name,value in files.items():
        require(digest(folder/name)==value,'Installed file changed: '+name)
    return files

def stage(archive, expected, current):
    require(re.fullmatch('[a-fA-F0-9]{64}',expected or ''),'Provide --sha256 from trusted build output')
    releases=ROOT/'releases'
    releases.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=releases) as tmp:
        work=Path(tmp)
        # Keep staging private and verify the exact copy used for deployment.
        local=work/'release.zip'
        shutil.copyfile(archive,local)
        require(digest(local)==expected.lower(),'Archive checksum mismatch')
        dest=work/'build'
        dest.mkdir()
        with zipfile.ZipFile(local) as z:
            manifest=json.loads(z.read('manifest.json'))
            files=manifest['files']
            validate(files)
            old={}
            if manifest['base']:
                require(current and current.name==manifest['base'],'Patch does not match active build')
                old=verify(current)
            names={'payload/'+n for n,h in files.items() if old.get(n)!=h}
            require(len(z.infolist())==len(names)+1 and set(z.namelist())==names|{'manifest.json'},
                    'Unexpected or missing patch members')
            needed=sum(z.getinfo(n).file_size for n in names)
            require(shutil.disk_usage(work).free>needed+1024**3,'Insufficient disk space for staging')
            for name,value in files.items():
                target=dest/name
                target.parent.mkdir(parents=True,exist_ok=True)
                if old.get(name)==value:
                    os.link(current/name,target)
                else:
                    with z.open('payload/'+name) as src,target.open('xb') as dst:
                        shutil.copyfileobj(src,dst,1024*1024)
                    require(digest(target)==value,'Bad file checksum: '+name)
                    target.chmod(0o755 if name.endswith('.sh') or '/Binaries/' in name else 0o644)
        check_elf(dest/BINARY)
        (dest/'.manifest').write_text(json.dumps(files))
        final=releases/identity(files)
        if final.exists():
            verify(final)
        else:
            dest.rename(final)
        return final

def run(*args):
    subprocess.run(args,check=True)

def pointer(name):
    link=ROOT/name
    if not link.is_symlink():
        return None
    target=link.resolve(strict=True)
    require(target.parent==ROOT/'releases','Invalid release pointer')
    return target

def switch(name,target):
    link=ROOT/name
    if not target:
        link.unlink(missing_ok=True)
        return
    tmp=ROOT/(name+'.next')
    tmp.unlink(missing_ok=True)
    tmp.symlink_to(target,target_is_directory=True)
    os.replace(tmp,link)

def mm_health():
    with urllib.request.urlopen('http://127.0.0.1:8787/v1/health',timeout=4) as r:
        require(json.load(r).get('ok') is True,'Matchmaker not ready')

def wait_ready():
    last=None
    for _ in range(60):
        time.sleep(2)
        pid=subprocess.check_output(['systemctl','show',UNIT,'-p','MainPID','--value'],text=True).strip()
        sockets=subprocess.check_output(['ss','-Hlunp','sport = :7777'],text=True)
        if pid!='0' and 'pid='+pid+',' in sockets:
            if last!=pid:
                last=pid
                continue
            mm_health()
            return
        last=None
    raise RuntimeError('Unreal did not bind UDP 7777 within 120 seconds')

def activate(target):
    current=pointer('current')
    previous=pointer('previous')
    require(target and target!=current,'No different release to activate')
    mm_health()
    try:
        switch('current',target)
        run('systemctl','restart',UNIT)
        wait_ready()
        switch('previous',current)
        run('systemctl','enable',UNIT)
    except (Exception,KeyboardInterrupt):
        print('Restoring prior Unreal release',file=sys.stderr)
        switch('current',current)
        switch('previous',previous)
        run('systemctl','restart' if current else 'stop',UNIT)
        raise
    print('Active release',target.name)

def setup(address):
    import pwd
    require(ipaddress.IPv4Address(address).is_global,'Supply the EC2 public IPv4 address')
    require(MM.is_file() and any(re.fullmatch(r'ABYSS_SERVER_KEY=[A-Za-z0-9_-]{24,}',s)
                                for s in MM.read_text().splitlines()),'Install the matchmaker first')
    mm_health()
    try:
        user=pwd.getpwnam('abyss-unreal')
        require(user.pw_uid!=0 and user.pw_shell.endswith('nologin'),'Unexpected service account')
    except KeyError:
        run('useradd','--system','--user-group','--no-create-home','--shell','/sbin/nologin','abyss-unreal')
    run('install','-m','0644',str(HERE/UNIT),str(SERVICE))
    with ENV.open('w') as f:
        os.fchmod(f.fileno(),0o600)
        f.write('ABYSS_PUBLIC_ADDR='+address+'\n')
    run('systemctl','daemon-reload')
    print('Service installed. Apply a release to start it.')

def main():
    if sys.argv[1:2]==['pack']:
        p=argparse.ArgumentParser()
        p.add_argument('source',type=Path)
        p.add_argument('output',type=Path)
        p.add_argument('--base',type=Path)
        a=p.parse_args(sys.argv[2:])
        return pack(a.source,a.output,a.base)
    p=argparse.ArgumentParser(allow_abbrev=False)
    p.add_argument('--production',action='store_true',required=True)
    product=p.add_mutually_exclusive_group(required=True)
    for flag in ['--unreal','--matchmaker']:
        product.add_argument(flag,action='store_true')
    action=p.add_mutually_exclusive_group(required=True)
    for flag in ['--status','--rollback','--install','--check']:
        action.add_argument(flag,action='store_true')
    action.add_argument('--apply',type=Path)
    p.add_argument('--public-ip')
    p.add_argument('--sha256')
    p.add_argument('--approve-production',action='store_true')
    a=p.parse_args()
    require(platform.system()=='Linux' and os.geteuid()==0,'Run via sudo on the Linux host')
    require(a.status or a.check or a.approve_production,'Requires --approve-production')
    import fcntl
    lock=open('/run/abyss-release.lock','a')
    fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    if a.matchmaker:
        require(a.install or a.check,'Matchmaker accepts --check or --install')
        installer=HERE/'mm/deploy.sh'
        if not installer.is_file():
            installer=Path('/opt/abyss-deploy/abyss-mm/deploy.sh')
        require(installer.is_file(),'Stage the private abyss-mm package under /opt/abyss-deploy first')
        return run('bash',str(installer),'--apply' if a.install else '--check')
    require(platform.machine()=='x86_64','Requires an x86_64 EC2 instance')
    os.umask(0o022)
    for tool in ['systemctl','ss','ldd','useradd','install','runuser']:
        require(shutil.which(tool),'Missing '+tool)
    current=pointer('current')
    if a.status or a.check:
        print('Active',current,'Previous',pointer('previous'))
        print('Available bytes',shutil.disk_usage('/opt').free)
        run('ss','-Hlunp','sport = :7777')
        mm_health()
        if current:
            verify(current)
            run('systemctl','is-active',UNIT)
        return
    if a.install:
        return setup(a.public_ip or '')
    require(not a.apply or a.apply.is_file(),'Supply a regular release zip file')
    require(ENV.exists() and SERVICE.exists(),'Install the Unreal service first')
    ROOT.mkdir(parents=True,exist_ok=True)
    target=pointer('previous') if a.rollback else stage(a.apply,a.sha256,current)
    require(target,'No rollback release')
    verify(target)
    result=subprocess.run(['runuser','-u','abyss-unreal','--','ldd',str(target/BINARY)],
                          check=True,text=True,stdout=subprocess.PIPE)
    require('not found' not in result.stdout,result.stdout)
    activate(target)

if __name__=='__main__':
    main()
