#!/usr/bin/env python3
"""Provision the shared production ledger and enable verified Abyss earning.
Run as root on the managed EC2 host after deploying the reviewed release.
No historical scores are imported. No secrets are printed.
"""
import argparse
import fcntl
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess as sp
import tempfile
import uuid

ROOT = Path('/opt/sheety-universe/production')
REPO = Path(__file__).resolve().parents[2]
DB = 'sheety_universe_prod'
OWNER = 'sheety_universe_owner_prod'
ROLE = 'sheety_abyss_rewards_prod'
UNITS = ['sheety-production-onda.service', 'sheety-production-abyss.service']
MARKER = '# SHEETY ABYSS SP'
IDENT = re.compile(r'^[a-z_][a-z0-9_]{0,62}$')

def run(*args, **kwargs):
    return sp.run(args, check=True, **kwargs)

def admin(db, statement, capture=False):
    if not IDENT.fullmatch(db):
        raise ValueError('Unsupported database name')
    p = run('runuser', '-u', 'postgres', '--', 'psql', '-X', '-w', '-Atq',
            '-v', 'ON_ERROR_STOP=1', '-d', db, input=statement, text=True,
            stdout=sp.PIPE if capture else sp.DEVNULL, cwd='/tmp')
    return p.stdout.strip() if capture else None

def write(path, data, mode=0o600):
    if path.is_symlink():
        raise ValueError('Refusing symlink: ' + str(path))
    path.parent.mkdir(parents=True, exist_ok=True)
    # Configuration archives are made by the managed deploy user. Match the
    # existing private app env owner, not root; systemd reads EnvironmentFile
    # as root and no group/world access is granted.
    references = {'abyss-sp-ledger.env':'onda.env', 'cheat-sp-ledger.env':'cheat.env'}
    owner = None
    if path.parent == ROOT/'config' and path.name in references:
        reference = path.parent/references[path.name]
        info = reference.lstat()
        if not stat.S_ISREG(info.st_mode) or info.st_mode & 0o077:
            raise ValueError('Managed application environment must be a private regular file')
        if mode != 0o600:
            raise ValueError('Ledger credentials must remain mode 0600')
        owner = (info.st_uid, info.st_gid)
    fd, name = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, 'w') as out:
            out.write(data)
        if owner is not None:
            os.chown(name, *owner)
        os.chmod(name, mode)
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)

def choose_db(explicit):
    names = admin('postgres', "SELECT datname FROM pg_database WHERE datallowconn AND NOT datistemplate;", True).splitlines()
    known = []
    for name in names:
        if not IDENT.fullmatch(name):
            raise ValueError('Unrecognized database name; inspect existing databases first')
        if admin(name, "SELECT to_regclass('universe.points_entries') IS NOT NULL OR to_regclass('universe.accounts') IS NOT NULL;", True) == 't':
            known.append(name)
    prod = [n for n in known if 'staging' not in n and 'test' not in n and 'scratch' not in n]
    if explicit:
        if explicit not in prod and (explicit != DB or explicit in names):
            raise ValueError('Requested database is not an established production ledger')
        if prod and explicit not in prod:
            raise ValueError('Refusing to create a second production ledger')
        return explicit, explicit in names
    if len(prod) > 1:
        raise ValueError('Multiple possible production ledgers: use --database NAME after review')
    if prod:
        return prod[0], True
    if DB in names:
        raise ValueError('Existing default database does not contain a known Universe schema; inspect manually')
    return DB, False

def role_exists(role):
    return admin('postgres', f"SELECT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='{role}');", True) == 't'

def configure_hba(db):
    path = Path(admin('postgres', 'SHOW hba_file;', True))
    original = path.read_text()
    start, end = '# BEGIN SHEETY ABYSS SP', '# END SHEETY ABYSS SP'
    clean = re.sub(re.escape(start)+r'.*?'+re.escape(end)+r'\n?', '', original, flags=re.S)
    entries = [start, f'host {db} {ROLE} 127.0.0.1/32 scram-sha-256',
               f'local all {ROLE} reject', f'host all {ROLE} 0.0.0.0/0 reject',
               f'host all {ROLE} ::/0 reject', end]
    mode = path.stat().st_mode & 0o777
    # Preserve PostgreSQL file owner and metadata by writing in place.
    try:
        path.write_text('\n'.join(entries)+'\n'+clean)
        if admin('postgres', 'SELECT count(*) FROM pg_hba_file_rules WHERE error IS NOT NULL;', True) != '0':
            raise ValueError('Invalid PostgreSQL access rules')
        if admin('postgres', 'SELECT pg_reload_conf();', True) != 't':
            raise ValueError('PostgreSQL reload failed')
    except BaseException:
        path.write_text(original)
        admin('postgres', 'SELECT pg_reload_conf();')
        raise
    os.chmod(path, mode)

def smoke(db, password):
    subject = 'abyss-activation-' + uuid.uuid4().hex
    event = str(uuid.uuid4())
    other = str(uuid.uuid4())
    bonus = str(uuid.uuid4())
    respin = str(uuid.uuid4())
    env = {k:v for k,v in os.environ.items() if not k.startswith('PG')}
    env.update(PGHOST='127.0.0.1', PGPORT='5432', PGDATABASE=db, PGUSER=ROLE,
               PGPASSWORD=password, PGCONNECT_TIMEOUT='5')
    statement = f"""
BEGIN;
DO $test$
BEGIN
 IF universe.abyss_balance('{subject}') <> 0 THEN RAISE EXCEPTION 'Unexpected fixture balance'; END IF;
 IF universe.credit_abyss_flight('{subject}','{event}',42) <> 42 THEN RAISE EXCEPTION 'Credit failed'; END IF;
 IF universe.credit_abyss_flight('{subject}','{event}',42) <> 42 THEN RAISE EXCEPTION 'Duplicate credit'; END IF;
 IF universe.credit_abyss_flight('{subject}','{other}',3) <> 45 THEN RAISE EXCEPTION 'Second credit failed'; END IF;
 IF universe.abyss_balance('{subject}') <> 45 THEN RAISE EXCEPTION 'Balance failed'; END IF;
 IF universe.credit_abyss_flight('{subject}','{bonus}',600) <> 645 THEN RAISE EXCEPTION 'Respin fixture credit failed'; END IF;
 IF universe.abyss_respin_v2('{subject}','{respin}',2,'green') <> jsonb_build_object('charged',true,'balance',595) THEN RAISE EXCEPTION 'Respin debit failed'; END IF;
 IF universe.abyss_respin_v2('{subject}','{respin}',2,'green') <> jsonb_build_object('charged',true,'balance',595) THEN RAISE EXCEPTION 'Duplicate respin'; END IF;
 IF universe.abyss_balance('{subject}') <> 595 THEN RAISE EXCEPTION 'Respin balance failed'; END IF;
 IF (universe.portal_rewards('{subject}','status','',NULL)->>'balance')::bigint <> 595 THEN RAISE EXCEPTION 'Portal reward catalog balance failed'; END IF;

 BEGIN
  PERFORM universe.credit_abyss_flight('{subject}','{event}',99);
  RAISE EXCEPTION 'Conflicting credit accepted';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM <> 'Conflicting event' THEN RAISE; END IF;
 END;
END $test$;
ROLLBACK;
"""
    run('psql','-X','-w','-q','-v','ON_ERROR_STOP=1', input=statement, text=True, env=env, stdout=sp.DEVNULL)

def active_release_checks():
    for unit in UNITS:
        run('systemctl','is-active','--quiet',unit)
    onda = ROOT/'current'/'onda'
    abyss = ROOT/'current'/'abyss'
    if not (onda/'server'/'abyss-rewards.js').is_file():
        raise ValueError('Deploy latest Onda release before activating')
    if 'ABYSS_SP_EARNING' not in (abyss/'sheet-auth.js').read_text():
        raise ValueError('Deploy latest Abyss release before activating')
    if admin('sheety_onda_prod', "SELECT to_regclass('public.sheet_abyss_reward_outbox') IS NOT NULL;", True) != 't':
        raise ValueError('Onda outbox migration missing; deploy latest release first')

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--activate', action='store_true', required=True)
    ap.add_argument('--database', help='Existing production ledger, if multiple are discovered')
    args = ap.parse_args()
    if os.geteuid() != 0:
        raise ValueError('Run with sudo')
    if not (ROOT/'config'/'deployment.json').is_file():
        raise ValueError('Managed production deployment not found')
    with open('/run/lock/sheety-abyss-sp.lock','w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        active_release_checks()
        db, exists = choose_db(args.database)
        print('Using production Universe ledger:',db,flush=True)
        if not exists:
            if role_exists(OWNER):
                raise ValueError('Existing owner without ledger; inspect before proceeding')
            admin('postgres', f'CREATE ROLE {OWNER} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;')
            admin('postgres', f'CREATE DATABASE {db} OWNER {OWNER};')
            admin('postgres', f'REVOKE CONNECT ON DATABASE {db} FROM PUBLIC;')
            owner = OWNER
        else:
            owner = admin(db, "SELECT pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname='universe';", True)
            if not IDENT.fullmatch(owner):
                raise ValueError('Existing ledger schema owner could not be verified')
            backup = ROOT/'backups'/('universe-pre-abyss-'+uuid.uuid4().hex+'.dump')
            fd = os.open(backup,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
            with os.fdopen(fd,'wb') as output:
                run('runuser','-u','postgres','--','pg_dump','-Fc','-d',db,stdout=output,cwd='/tmp')
            run('pg_restore','--list',str(backup),stdout=sp.DEVNULL)
        secret_file = ROOT/'config'/'abyss-sp-ledger.env'
        if secret_file.is_symlink():
            raise ValueError('Unexpected credential symlink')
        prior = secret_file.read_text() if secret_file.exists() else None
        if role_exists(ROLE):
            if not prior or not prior.startswith(MARKER+'\n'):
                raise ValueError('Existing reward role is not owned by this activation')
            match = re.search(r'postgresql://'+ROLE+r':([a-f0-9]{64})@127\.0\.0\.1:5432/([a-z0-9_]+)',prior)
            if not match or match.group(2)!=db:
                raise ValueError('Existing reward role points to a different database')
            password = match.group(1)
            if admin('postgres', f"SELECT NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls) AND NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid) FROM pg_roles WHERE rolname='{ROLE}';",True)!='t':
                raise ValueError('Reward role has excessive privileges')
        else:
            password = secrets.token_hex(32)
            admin('postgres', f"SET password_encryption='scram-sha-256'; CREATE ROLE {ROLE} LOGIN PASSWORD '{password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;")
        # Record credentials before any retryable migration steps.
        base_config=MARKER+'\nUNIVERSE_ABYSS_REWARDS_DATABASE_URL=postgresql://'+ROLE+':'+password+'@127.0.0.1:5432/'+db+'\nABYSS_SP_EARNING=1\n'
        if not prior:write(secret_file,base_config)
        for migration in sorted((REPO/'universe'/'migrations').glob('*.sql')):
            admin(db, f'SET ROLE {owner};\n'+migration.read_text())
        admin(db, f"""
GRANT CONNECT ON DATABASE {db} TO {ROLE};
GRANT USAGE ON SCHEMA universe TO {ROLE};
REVOKE ALL ON ALL TABLES IN SCHEMA universe FROM {ROLE};
REVOKE ALL ON ALL SEQUENCES IN SCHEMA universe FROM {ROLE};
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA universe FROM {ROLE};
GRANT EXECUTE ON FUNCTION universe.credit_abyss_flight(text,uuid,integer),universe.abyss_balance(text),universe.abyss_respin_v2(text,uuid,integer,text),universe.portal_rewards(text,text,text,uuid),universe.community_experience(text),universe.community_enter_v11(text,uuid,uuid,jsonb),universe.community_directory(uuid,integer),universe.community_preferences(text,jsonb),universe.community_read_notice(text,uuid),universe.community_claim_v11(text,uuid,text),universe.community_admin_v11(text,text,jsonb),universe.community_tick_v11(),universe.community_wait(text,text) TO {ROLE};
""")
        configure_hba(db)
        smoke(db,password)
        print('Ledger credit, duplicate retry, conflict and balance checks passed.',flush=True)
        paths = [Path('/etc/systemd/system')/(u+'.d')/'90-abyss-sp.conf' for u in UNITS]
        previous = [p.read_text() if p.exists() else None for p in paths]
        if any(v is not None and not v.startswith(MARKER) for v in previous):
            raise ValueError('Unmanaged systemd override; inspect manually')
        try:
            write(secret_file,base_config+'ABYSS_RESPINS_ENABLED=1\n')
            write(paths[0],MARKER+'\n[Service]\nEnvironmentFile='+str(secret_file)+'\n',0o644)
            write(paths[1],MARKER+'\n[Service]\nEnvironment=ABYSS_SP_EARNING=1\n',0o644)
            run('systemctl','daemon-reload')
            for unit in UNITS:
                run('systemctl','restart',unit)
            for unit in UNITS:
                run('systemctl','is-active','--quiet',unit)
            for url in ['http://127.0.0.1:4321/api/health','http://127.0.0.1:4323/healthz']:
                run('curl','--fail','--silent','--show-error','--retry','8','--retry-connrefused','--retry-delay','1',url,stdout=sp.DEVNULL)
            # Production authority proxy must now require authentication, not return disabled.
            for endpoint in ['http://127.0.0.1:4321/api/auth/sheet/abyss-authority','http://127.0.0.1:4323/api/sheet/authority']:
                result=run('curl','--silent','--show-error','-o','/dev/null','-w','%{http_code}','-X','POST',endpoint,capture_output=True,text=True)
                if result.stdout!='401':
                    raise ValueError('Authority endpoint is not enabled or not protected: '+endpoint)
        except BaseException:
            write(secret_file,prior or base_config)
            for path,old in zip(paths,previous):
                if old is None:
                    path.unlink(missing_ok=True)
                else:
                    write(path,old,0o644)
            run('systemctl','daemon-reload')
            for unit in UNITS:
                run('systemctl','restart',unit)
            raise
        print('SP earning enabled. Sign in and complete a flight to verify end-to-end credit.',flush=True)

if __name__=='__main__':
    main()
