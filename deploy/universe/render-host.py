"""Render configuration for operator review. Installs nothing."""
import argparse
from room_routes import locations
import os
from pathlib import Path
import re
import shutil
p=argparse.ArgumentParser()
p.add_argument('environment',choices=['staging','production'])
p.add_argument('output',type=Path)
p.add_argument('--game-ports',type=int,nargs=2,metavar=('NEXUS','QUANTUM'),
               help='Route multiplayer on the production Onda host')
a=p.parse_args()
if a.game_ports and a.environment!='production':
    p.error('Games require the production www portal origin')
env=a.environment
root=Path(os.environ['UNIVERSE_ROOT']).resolve()/env
node=os.environ.get('SERVICE_NODE') or shutil.which('node')
if not node or not Path(node).is_absolute() or not Path(node).is_file() or not re.fullmatch(r'[\w/.-]+',str(root)) or not re.fullmatch(r'[\w/.-]+',node):
    p.error('Runtime and installation paths must be absolute simple paths')
a.output.mkdir(parents=True,exist_ok=False)
ports=dict(zip(['portal','onda','cheat','abyss'],range(4310 if env=='staging' else 4320,4314 if env=='staging' else 4324)))
commands={'portal':'portal.mjs','onda':'server/service.js','cheat':'node_modules/next/dist/bin/next start --hostname 127.0.0.1','abyss':'server.js'}
for app,port in ports.items():
    prefix=f'sheety-{env}-{app}'
    lines=['[Unit]',f'Description=SheeTy Universe {env} {app}','[Service]',f'User={prefix}',f'WorkingDirectory={root}/current/{app}']
    if app in ['cheat','onda']:
        lines.append(f'EnvironmentFile={root}/config/{app}.env')
    lines.extend([f'Environment=NODE_ENV=production',f'Environment=PORT={port}','Environment=BIND_ADDRESS=127.0.0.1',
                  f'ExecStart={node} {commands[app]}'+(f' -p {port}' if app=='cheat' else ''),'Restart=on-failure','RestartSec=3','NoNewPrivileges=true','UMask=0077','[Install]','WantedBy=multi-user.target'])
    (a.output/(prefix+'.service')).write_text('\n'.join(lines)+'\n')
    name=('www' if app=='portal' else app) + ('-staging' if env=='staging' else '') + '.sheethole.net'
    gate='auth_basic "Private staging";\n    auth_basic_user_file /etc/nginx/sheety-staging.htpasswd;' if env=='staging' else ''
    (a.output/(prefix+'.conf')).write_text(f'''limit_req_zone $binary_remote_addr zone=su_{env}_{app}:1m rate=30r/s;
server {{
    listen 443 ssl;
    server_name {name};
    ssl_certificate /etc/letsencrypt/live/{name}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/{name}/privkey.pem;
    {gate}
    client_max_body_size 8m;
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    {locations(*a.game_ports).lstrip() if app=='onda' and a.game_ports else ''}
    location / {{
        limit_req zone=su_{env}_{app} burst=60 nodelay;
        proxy_pass http://127.0.0.1:{port};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header Connection "";
    }}
}}
''')
for job,calendar in [('full','*-*-* 00,06,12,18:00:00 America/New_York'),('intraday','*:0/15'),('crypto','*:0/5')]:
    prefix=f'sheety-{env}-scan-{job}'
    (a.output/(prefix+'.service')).write_text(f'''[Unit]
Description=SheeTy {env} {job} scanner
[Service]
Type=oneshot
User=sheety-{env}-onda
WorkingDirectory={root}/current/onda
EnvironmentFile={root}/config/onda.env
ExecStart={node} deploy/ec2/job.js {job}
NoNewPrivileges=true
UMask=0077
''')
    (a.output/(prefix+'.timer')).write_text(f'''[Unit]
Description=SheeTy {env} {job} schedule
[Timer]
OnCalendar={calendar}
Persistent=true
[Install]
WantedBy=timers.target
''')
