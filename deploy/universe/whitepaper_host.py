"""Enable the public whitepaper hostname independently of application releases."""
import argparse
import fcntl
import os
from pathlib import Path
import socket
import subprocess as sp
import tempfile
from urllib.request import urlopen

from nginx_install import WEBROOT, cert_for, command, http_server, nginx_files, retire_servers, validate_nginx

HOST = 'whitepaper.sheethole.net'
DEST = Path('/etc/nginx/conf.d/01-sheety-whitepaper.conf')
MARKER = '# Managed SheeTy whitepaper host\n'
PORTAL = 'http://127.0.0.1:4320'


def render(cert=None):
    config = MARKER + http_server(HOST, bool(cert))
    if cert:
        config += f"""server {{
    listen 443 ssl;
    server_name {HOST};
    ssl_certificate {cert}/fullchain.pem;
    ssl_certificate_key {cert}/privkey.pem;
    add_header X-Content-Type-Options nosniff always;
    location = / {{ proxy_pass {PORTAL}/whitepaper.html; }}
    location = /whitepaper.html {{ proxy_pass {PORTAL}/whitepaper.html; }}
    location = /whitepaper.css {{ proxy_pass {PORTAL}/whitepaper.css; }}
    location = /universe.css {{ proxy_pass {PORTAL}/universe.css; }}
    location = /universe-icon.svg {{ proxy_pass {PORTAL}/universe-icon.svg; }}
    location / {{ return 404; }}
}}
"""
    return config


def verify(url):
    with urlopen(url, timeout=15) as result:
        if result.status != 200 or b'SheeTy Universe<br><em>Whitepaper.' not in result.read():
            raise ValueError('Whitepaper not found at ' + url)


def write_config(data):
    with tempfile.NamedTemporaryFile(mode='w', dir=DEST.parent, prefix='.whitepaper-', delete=False) as stream:
        temp = Path(stream.name)
        stream.write(data)
    try:
        temp.chmod(0o644)
        os.replace(temp, DEST)
    finally:
        temp.unlink(missing_ok=True)


def activate(public_ip, email):
    addresses = {entry[4][0] for entry in socket.getaddrinfo(HOST, 443, type=socket.SOCK_STREAM)}
    if addresses != {public_ip}:
        raise ValueError(f'{HOST} must resolve to {public_ip}; check A and AAAA records')
    verify(PORTAL + '/whitepaper.html')
    if DEST.is_symlink():
        raise ValueError('Unexpected symlink at managed virtual host')
    original = DEST.read_text() if DEST.exists() else None
    if original is not None and not original.startswith(MARKER):
        raise ValueError('Refusing to replace an unrelated Nginx configuration')
    for path in nginx_files():
        if path == DEST:
            continue
        data = path.read_text()
        if retire_servers(data, {HOST}) != data:
            raise ValueError('Existing virtual host for ' + HOST + ' requires manual review: ' + str(path))
    for path in [WEBROOT.parent, WEBROOT, WEBROOT / '.well-known', WEBROOT / '.well-known/acme-challenge']:
        if path.is_symlink():
            raise ValueError('Unexpected ACME webroot symlink')
        path.mkdir(mode=0o755, parents=True, exist_ok=True)
        path.chmod(0o755)
    cert = cert_for(HOST)
    try:
        if cert is None:
            write_config(render())
            validate_nginx()
            if DEST not in nginx_files():
                raise ValueError('Whitepaper host is outside the active Nginx includes')
            command('systemctl', 'reload', 'nginx')
            command('certbot', 'certonly', '--webroot', '-w', str(WEBROOT), '-d', HOST,
                    '--non-interactive', '--agree-tos', '--email', email, '--keep-until-expiring')
            cert = cert_for(HOST)
            if cert is None:
                raise ValueError('Whitepaper certificate not found after issuance')
        write_config(render(cert))
        validate_nginx()
        if DEST not in nginx_files():
            raise ValueError('Whitepaper host is outside the active Nginx includes')
        command('systemctl', 'reload', 'nginx')
        verify('https://' + HOST + '/')
        command('certbot', 'renew', '--dry-run', '--cert-name', cert.name)
    except BaseException:
        if original is None:
            DEST.unlink(missing_ok=True)
        else:
            write_config(original)
        validate_nginx()
        command('systemctl', 'reload', 'nginx')
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--public-ip', default='52.55.247.4')
    parser.add_argument('--certificate-email', required=True)
    parser.add_argument('--approve-production', action='store_true', required=True)
    args = parser.parse_args()
    if os.geteuid() != 0:
        parser.error('Run with sudo after deploying the portal and configuring DNS')
    with open('/var/lock/sheety-universe-install.lock', 'a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        activate(args.public_ip, args.certificate_email)
    print('Verified: https://' + HOST + '/')


if __name__ == '__main__':
    main()
