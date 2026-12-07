"""Backup, rehearse and apply migrations for installer-managed databases."""
import os
import hashlib
import re
import subprocess as sp
from urllib.parse import urlsplit, urlunsplit

APPS = ('onda', 'cheat')

def db_names(app, environment="production"):
    if app not in APPS:
        raise ValueError('Unknown database application')
    if environment not in ('production','staging'):
        raise ValueError('Unknown database environment')
    suffix='prod' if environment=='production' else 'staging'
    return 'sheety_'+app+'_'+suffix, 'sheety_restore_test_'+app+'_'+suffix

def read_env(path):
    values = {}
    for line in path.read_text().splitlines():
        if line and not line.startswith('#'):
            key, separator, value = line.partition('=')
            if not separator or not re.fullmatch('[A-Z][A-Z0-9_]*', key):
                raise ValueError('Expected literal environment assignments in '+str(path))
            values[key] = value
    return values

def database_urls(root, app):
    live, scratch = db_names(app, root.name)
    file = root/'config'/(app+'.env')
    if file.is_symlink() or file.stat().st_mode & 0o077:
        raise ValueError('Managed database environment must be private')
    url = read_env(file)['DATABASE_URL']
    parts = urlsplit(url)
    if parts.scheme not in ('postgresql','postgres') or parts.hostname != '127.0.0.1' or parts.port != 5432 or parts.username != live or parts.path != '/'+live or not parts.password or parts.query or parts.fragment:
        raise ValueError('Managed database URL differs from the dedicated database identity')
    return url, urlunsplit(parts._replace(path='/'+scratch))

def pg_env(url):
    parts = urlsplit(url)
    return {**{key:value for key,value in os.environ.items() if not key.startswith('PG')},
            'PGHOST':parts.hostname, 'PGPORT':str(parts.port), 'PGUSER':parts.username,
            'PGPASSWORD':parts.password, 'PGDATABASE':parts.path[1:], 'PGCONNECT_TIMEOUT':'5'}

def sql(url, statement, *, capture=False):
    command = ['psql','-X','-w','-v','ON_ERROR_STOP=1']
    if capture:
        command += ['-At']
    result = sp.run(command, input=statement, text=True, env=pg_env(url), check=True,
                    stdout=sp.PIPE if capture else sp.DEVNULL)
    return result.stdout.strip() if capture else None

def apply(app, release, url):
    if app == 'onda':
        sp.run(['psql','-X','-w','-v','ON_ERROR_STOP=1','-1','-f',str(release/'server/schema.sql')],
               env=pg_env(url), check=True, stdout=sp.DEVNULL)
        if sql(url, "SELECT to_regclass('market_snapshots') IS NOT NULL AND to_regclass('account_sessions') IS NOT NULL;", capture=True) != 't':
            raise ValueError('OndaSheeT migration verification failed')
        if 'sheet_identity_profiles' in (release/'server/schema.sql').read_text():
            required=['sheet_identity_profiles','sheet_login_codes','sheet_abyss_sessions','sheet_abyss_profiles']
            checks=' AND '.join("to_regclass('"+name+"') IS NOT NULL" for name in required)
            if sql(url,'SELECT '+checks+';',capture=True)!='t':
                raise ValueError('SheeT ID schema verification failed')
    else:
        env = {**os.environ,'DATABASE_URL':url}
        command = ['node','node_modules/prisma/build/index.js','migrate']
        for operation in ['deploy','status']:
            sp.run(command+[operation,'--schema=prisma/schema.prisma'],cwd=release,env=env,check=True)
        required = ['User','GameSession','UserSkill','QuestionExposure','QuestionCalibration']
        checks = ' AND '.join("to_regclass('public.\""+name+"\"') IS NOT NULL" for name in required)
        if sql(url, 'SELECT '+checks+';', capture=True) != 't':
            raise ValueError('CheaTSheeT migration verification failed')

def ensure_compatible(previous, record, release, old_release=None):
    """Conservatively reject migration changes without established rollback compatibility."""
    old = previous.get('migrations', {})
    new = record['migrations']
    if old == new:
        return
    if any(name not in new for name in old):
        raise ValueError('Migration removal requires a separately reviewed recovery plan')
    changes = []
    for name, checksum in old.items():
        if new[name] == checksum:
            continue
        if name != 'server/schema.sql' or old_release is None:
            raise ValueError('Changed existing migration requires a separately reviewed recovery plan')
        previous_sql = (old_release/name).read_text()
        current_sql = (release/name).read_text()
        if not current_sql.startswith(previous_sql):
            raise ValueError('Rewritten Onda schema requires a separately reviewed recovery plan')
        changes.append(current_sql[len(previous_sql):])
    changes.extend((release/name).read_text() for name in new.keys()-old.keys())
    for data in changes:
        data = re.sub(r'--[^\n]*|/\*.*?\*/','',data,flags=re.S)
        statements = [s.strip() for s in data.split(';') if s.strip()]
        for statement in statements:
            if re.match(r'^CREATE\s+(TABLE|INDEX)\b',statement,re.I):
                continue
            # This partial unique index is on the newly introduced respin intent
            # table only. The prior app cannot write it; scratch restore still
            # verifies the constraint before applying it to production.
            if re.fullmatch(r"CREATE\s+UNIQUE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+sheet_abyss_one_pending_respin\s+ON\s+sheet_abyss_respin_orders\s*\(subject\)\s+WHERE\s+status\s*=\s*'pending'",statement,re.I) and any(
                re.match(r'^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+sheet_abyss_respin_orders\s*\(',candidate,re.I)
                for candidate in statements):
                continue
            if re.match(r'^ALTER\s+TABLE\s+[^;]+?\s+ADD\s+COLUMN\b',statement,re.I) and not re.search(
                    r'\b(DROP|TRUNCATE|DELETE|UPDATE|RENAME|NOT\s+NULL|DEFAULT|REFERENCES|UNIQUE|CHECK)\b',statement,re.I):
                continue
            raise ValueError('Non-additive migration requires a separately reviewed recovery plan')

def backup_and_migrate(root, app, release, record, backup, previous):
    live, scratch = database_urls(root, app)
    validate_migrations(release,record)
    if previous:
        ensure_compatible(previous, record, release, root/'current'/app)
    live_name, scratch_name = db_names(app, root.name)
    for url,name in [(live,live_name),(scratch,scratch_name)]:
        if sql(url,'SELECT current_database();',capture=True) != name:
            raise ValueError('Database connection points to the wrong target')
    # The scratch target is a dedicated, pre-provisioned database and never serves application data.
    sp.run(['pg_dump','--no-password','--format=custom','--file='+str(backup)],env=pg_env(live),check=True)
    sp.run(['pg_restore','--list',str(backup)],stdout=sp.DEVNULL,check=True)
    reset = 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
    sql(scratch,reset)
    try:
        sp.run(['pg_restore','--no-password','--single-transaction','--exit-on-error','--no-owner','--no-privileges','--dbname='+scratch_name,str(backup)],
               env=pg_env(scratch),check=True)
        apply(app,release,scratch)
    finally:
        sql(scratch,reset)
    apply(app,release,live)
    print(app+' backup restored and migrations verified',flush=True)

def validate_migrations(release,record):
    migrations=record.get('migrations')
    if not migrations:
        raise ValueError('Database release has no migration inventory')
    for name,checksum in migrations.items():
        path=release/name
        if not path.resolve().is_relative_to(release.resolve()) or hashlib.sha256(path.read_bytes()).hexdigest()!=checksum:
            raise ValueError('Migration inventory checksum mismatch')

