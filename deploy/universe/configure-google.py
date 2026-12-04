"""Configure Google OAuth for the two deployed account interfaces, without rebuilding."""
import fcntl
import getpass
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler

ROOT = Path('/opt/sheety-universe/production')
ORIGINS = {'onda': 'https://onda.sheethole.net', 'cheat': 'https://cheat.sheethole.net'}
START = {'onda': '/api/auth/google', 'cheat': '/api/auth/google/start'}
CALLBACK = '/api/auth/google/callback'

def validate(client, secret):
    if not re.fullmatch(r'[A-Za-z0-9_.-]+\.apps\.googleusercontent\.com', client):
        raise ValueError('Enter a Google web OAuth client ID (not an API key)')
    if not re.fullmatch(r'[A-Za-z0-9_.-]+', secret):
        raise ValueError('Enter the corresponding OAuth client secret')

def replace(text, updates):
    lines = []
    seen = set()
    for line in text.splitlines():
        key = line.partition('=')[0]
        if key in updates:
            if key in seen:
                raise ValueError('Duplicate managed environment key: '+key)
            seen.add(key)
            line = key+'='+updates[key]
        lines.append(line)
    lines.extend(k+'='+v for k,v in updates.items() if k not in seen)
    return '\n'.join(lines)+'\n'

def config_for(app, text, client, secret):
    values = {'GOOGLE_CLIENT_ID': client, 'GOOGLE_CLIENT_SECRET': secret}
    if app == 'onda':
        values.update(ONDAPULSE_PUBLIC_ORIGIN=ORIGINS[app], ONDAPULSE_REQUIRE_LOGIN='1')
    else:
        values.update(GOOGLE_REDIRECT_URI=ORIGINS[app]+CALLBACK, NEXT_PUBLIC_APP_URL=ORIGINS[app])
    return replace(text, values)

def atomic_write(path, content):
    fd, tmp = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, 'w') as stream:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(tmp, path)
    finally:
        Path(tmp).unlink(missing_ok=True)

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def verify_location(location, app, client):
    url = urlsplit(location)
    values = parse_qs(url.query)
    if (url.scheme, url.netloc, url.path) != ('https','accounts.google.com','/o/oauth2/v2/auth'):
        raise ValueError('Unexpected authorization destination')
    if values.get('client_id') != [client] or values.get('redirect_uri') != [ORIGINS[app]+CALLBACK] or not values.get('state'):
        raise ValueError('Google authorization request configuration mismatch')

def verify(app, client):
    for attempt in range(15):
        try:
            with build_opener(NoRedirect()).open(ORIGINS[app]+START[app], timeout=5):
                raise ValueError('Expected a redirect to Google')
        except HTTPError as error:
            if error.code in (302,303,307,308):
                verify_location(error.headers.get('Location',''), app, client)
                return
        except OSError:
            pass
        time.sleep(2)
    raise ValueError('Google sign-in start endpoint unavailable: '+app)

def restart(app):
    subprocess.run(['sudo','-n','systemctl','restart','sheety-production-'+app+'.service'], check=True)

def apply(paths, client, secret, restart_app=restart, verify_app=verify):
    validate(client, secret)
    originals = {}
    changes = {}
    for app, path in paths.items():
        if path.is_symlink() or not path.is_file() or path.stat().st_mode & 0o077 or path.stat().st_uid != os.getuid():
            raise ValueError('Expected deployment-owned private environment files')
        originals[app] = path.read_text()
        changes[app] = config_for(app, originals[app], client, secret)
    touched = []
    try:
        for app, path in paths.items():
            atomic_write(path, changes[app])
            touched.append(app)
        for app in paths:
            restart_app(app)
            verify_app(app, client)
    except BaseException:
        for app in touched:
            atomic_write(paths[app], originals[app])
        for app in touched:
            try: restart_app(app)
            except Exception: print('Rollback restart failed for '+app+'; inspect service status.')
        raise

def diagnose():
    """Print only the OAuth client and callback actually sent by the public sites.
    The client ID is public. Never print the redirect's state, nonce or tokens."""
    failed=False
    for app, origin in ORIGINS.items():
        try:
            with build_opener(NoRedirect()).open(origin+START[app],timeout=10):
                print(app+': did not redirect to Google')
                failed=True
        except HTTPError as error:
            url=urlsplit(error.headers.get('Location',''))
            if error.code not in (302,303,307,308) or (url.scheme,url.netloc)!=('https','accounts.google.com'):
                print(app+': login request unavailable (HTTP '+str(error.code)+')')
                failed=True
                continue
            values=parse_qs(url.query)
            client=values.get('client_id',[''])[0]
            redirect=values.get('redirect_uri',[''])[0]
            if re.fullmatch(r'[A-Za-z0-9_.-]+\.apps\.googleusercontent\.com',client):
                print(app+' OAuth client ID: '+client)
            else:
                print(app+': invalid OAuth client ID')
                failed=True
            expected=origin+CALLBACK
            print(app+' expected authorized redirect URI: '+expected)
            if redirect==expected:
                print(app+': callback SENT correctly; register this exact URI on the Google OAuth client above.')
            else:
                print(app+': callback mismatch in server configuration; run configure-google.py.')
                failed=True
        except OSError:
            print(app+': HTTPS request unavailable')
            failed=True
    if failed:raise SystemExit(1)

def main():
    if os.getuid() == 0:
        raise ValueError('Run as the original non-root deployment account, not sudo.')
    managed = json.loads((ROOT/'config/deployment.json').read_text())
    if managed.get('managed_install') != 1 or not managed.get('public_routing_verified'):
        raise ValueError('Expected an existing verified managed production installation')
    if not os.isatty(0):
        raise ValueError('Run interactively; do not pipe credentials.')
    print('Configure the same Google Web OAuth client for OndaSheeT and CheaTSheeT.')
    for origin in ORIGINS.values(): print('Authorized redirect URI:',origin+CALLBACK)
    client = input('OAuth client ID: ').strip()
    secret = getpass.getpass('OAuth client secret (hidden): ').strip()
    validate(client,secret)
    with (ROOT/'.release.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        apply({app:ROOT/'config'/(app+'.env') for app in ORIGINS}, client,secret)
    print('Both HTTPS login endpoints returned the expected Google authorization request.')
    print('Complete sign-in on each application to verify Google consent, callback and session.')

if __name__ == '__main__':
    try:
        if sys.argv[1:]==["--diagnose"]: diagnose()
        elif not sys.argv[1:]: main()
        else: raise SystemExit("Usage: configure-google.py [--diagnose]")
    except (Exception, KeyboardInterrupt):
        # Provider errors and command output can contain confidential data.
        raise SystemExit('Google configuration did not complete. Check prerequisites and service status; changed files were restored if activation failed.')
