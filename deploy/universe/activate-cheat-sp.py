#!/usr/bin/env python3
"""Enable CheaTSheeT shared SP bank unlocks on the production EC2 host."""
import argparse
import fcntl
import importlib.util
import os
from pathlib import Path
import re
import secrets
import subprocess as sp
import uuid

spec=importlib.util.spec_from_file_location('abyss_activation',Path(__file__).with_name('activate-abyss-sp.py'))
base=importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
ROOT=base.ROOT
ROLE='sheety_cheat_sp_prod'
MARKER='# SHEETY CHEAT SP'
UNIT='sheety-production-cheat.service'

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--activate',action='store_true',required=True)
    args=p.parse_args()
    if os.geteuid()!=0:raise ValueError('Run with sudo')
    with open('/run/lock/sheety-abyss-sp.lock','w') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        db,exists=base.choose_db(None)
        if not exists:raise ValueError('Activate shared Abyss ledger first')
        owner=base.admin(db,"SELECT pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname='universe';",True)
        if not base.IDENT.fullmatch(owner):raise ValueError('Unknown ledger owner')
        base.run('systemctl','is-active','--quiet',UNIT)
        secret=ROOT/'config'/'cheat-sp-ledger.env'
        if secret.is_symlink():raise ValueError('Unexpected credential symlink')
        prior=secret.read_text() if secret.exists() else ''
        if base.role_exists(ROLE):
            match=re.search(r'postgresql://'+ROLE+r':([a-f0-9]{64})@127\.0\.0\.1:5432/([a-z0-9_]+)',prior)
            if not prior.startswith(MARKER+'\n') or not match or match.group(2)!=db:raise ValueError('Existing role not managed by this activation')
            password=match.group(1)
            if base.admin('postgres',f"SELECT NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls) AND NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid) FROM pg_roles WHERE rolname='{ROLE}';",True)!='t':raise ValueError('Excessive reward role permissions')
        else:
            password=secrets.token_hex(32)
            base.admin('postgres',f"SET password_encryption='scram-sha-256'; CREATE ROLE {ROLE} LOGIN PASSWORD '{password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;")
        base.write(secret,MARKER+'\nUNIVERSE_CHEAT_SP_DATABASE_URL=postgresql://'+ROLE+':'+password+'@127.0.0.1:5432/'+db+'\nCHEAT_SP_ENABLED=1\n')
        migration=base.REPO/'universe'/'migrations'/'005-cheat-sp.sql'
        base.admin(db,f'SET ROLE {owner};\n'+migration.read_text())
        base.admin(db,f"""
GRANT CONNECT ON DATABASE {db} TO {ROLE};
GRANT USAGE ON SCHEMA universe TO {ROLE};
REVOKE ALL ON ALL TABLES IN SCHEMA universe FROM {ROLE};
REVOKE ALL ON ALL SEQUENCES IN SCHEMA universe FROM {ROLE};
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA universe FROM {ROLE};
GRANT EXECUTE ON FUNCTION universe.cheat_full_test_access(text,text,boolean) TO {ROLE};
""")
        hba=Path(base.admin('postgres','SHOW hba_file;',True))
        original=hba.read_text()
        start,end='# BEGIN SHEETY CHEAT SP','# END SHEETY CHEAT SP'
        clean=re.sub(re.escape(start)+r'.*?'+re.escape(end)+r'\n?','',original,flags=re.S)
        try:
            hba.write_text('\n'.join([start,f'host {db} {ROLE} 127.0.0.1/32 scram-sha-256',f'local all {ROLE} reject',f'host all {ROLE} 0.0.0.0/0 reject',f'host all {ROLE} ::/0 reject',end])+'\n'+clean)
            if base.admin('postgres','SELECT count(*) FROM pg_hba_file_rules WHERE error IS NOT NULL;',True)!='0':raise ValueError('Invalid HBA')
            if base.admin('postgres','SELECT pg_reload_conf();',True)!='t':raise ValueError('PostgreSQL reload failed')
        except BaseException:
            hba.write_text(original);base.admin('postgres','SELECT pg_reload_conf();');raise
        # Fixture runs in a rollback-only transaction; no actual user points are altered.
        subject='cheat-sp-fixture-'+uuid.uuid4().hex
        other='cheat-sp-fixture-'+uuid.uuid4().hex
        event=uuid.uuid4().hex
        base.admin(db,f"""
BEGIN;
SET LOCAL ROLE {owner};
UPDATE universe.prices SET active=true WHERE feature='timed_exam';
SELECT universe.post_points(universe.resolve_google('{subject}','cheat'),'earned',5000,'abyss','fixture','{event}');
SET LOCAL ROLE {ROLE};
DO $test$
DECLARE a jsonb; b jsonb; c jsonb; expected integer;
BEGIN
 a:=universe.cheat_full_test_access('{subject}','fixture-bank',false);
 expected:=(a->>'cost')::integer;
 IF (a->>'balance')::integer<>5000 OR expected<=0 OR expected>5000 THEN RAISE EXCEPTION 'Invalid price or balance'; END IF;
 b:=universe.cheat_full_test_access('{subject}','fixture-bank',true);
 c:=universe.cheat_full_test_access('{subject}','fixture-bank',true);
 IF NOT (b->>'unlocked')::boolean OR b<>c OR (b->>'balance')::integer<>5000-expected THEN RAISE EXCEPTION 'Duplicate or incorrect debit'; END IF;
 IF (universe.cheat_full_test_access('{other}','fixture-bank',true)->>'unlocked')::boolean THEN RAISE EXCEPTION 'Insufficient points accepted'; END IF;
END $test$;
ROLLBACK;
""")
        env={k:v for k,v in os.environ.items() if not k.startswith('PG')}
        env.update(PGHOST='127.0.0.1',PGPORT='5432',PGDATABASE=db,PGUSER=ROLE,PGPASSWORD=password,PGCONNECT_TIMEOUT='5')
        base.run('psql','-X','-w','-Atq','-v','ON_ERROR_STOP=1',input="SELECT universe.cheat_full_test_access('activation-read-check','fixture',false);",text=True,env=env,stdout=sp.DEVNULL)
        path=Path('/etc/systemd/system')/(UNIT+'.d')/'90-cheat-sp.conf'
        old=path.read_text() if path.exists() else None
        if old and not old.startswith(MARKER):raise ValueError('Unmanaged service override')
        previous=base.admin(db,"SELECT active FROM universe.prices WHERE feature='timed_exam';",True)
        if previous not in ('t','f'):raise ValueError('Full-test price missing')
        try:
            base.admin(db,"UPDATE universe.prices SET active=true WHERE feature='timed_exam';")
            base.write(path,MARKER+'\n[Service]\nEnvironmentFile='+str(secret)+'\n',0o644)
            base.run('systemctl','daemon-reload');base.run('systemctl','restart',UNIT)
            base.run('curl','--fail','--silent','--show-error','--retry','8','--retry-connrefused','--retry-delay','1','http://127.0.0.1:4322/',stdout=sp.DEVNULL)
        except BaseException:
            base.admin(db,"UPDATE universe.prices SET active="+('true' if previous=='t' else 'false')+" WHERE feature='timed_exam';")
            if old is None:path.unlink(missing_ok=True)
            else:base.write(path,old,0o644)
            base.run('systemctl','daemon-reload');base.run('systemctl','restart',UNIT);raise
        print('CheaTSheeT full-test SP unlocks enabled. Free practice remains free.')

if __name__=='__main__':main()

