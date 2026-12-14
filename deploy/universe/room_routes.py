"""Render Onda TLS server locations, suitable for an include inside the existing server."""
import argparse


def locations(nexus_port, quantum_port, zone='su_production_onda'):
    if nexus_port == quantum_port or not all(1024 <= n <= 65535 for n in (nexus_port,quantum_port)):
        raise ValueError('Choose two different loopback ports from 1024 through 65535')
    result=[]
    for game,port,timeout in [('nexus',nexus_port,135),('quantum',quantum_port,90)]:
        rate=zone or 'sheety_'+game+'_rooms'
        result.append(f'''    location ^~ /{game}-api/ {{
        limit_req zone={rate} burst=12 nodelay;
        proxy_pass http://127.0.0.1:{port};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout {timeout}s;
        proxy_buffering off;
        client_max_body_size 1k;
    }}''')
    return '\n'.join(result)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('nexus',type=int)
    parser.add_argument('quantum',type=int)
    args=parser.parse_args()
    print(locations(args.nexus,args.quantum,zone=None))
