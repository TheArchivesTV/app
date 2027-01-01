"""Pages build helpers. Refresh metadata only, never request video segments."""
import json
import ipaddress
import socket
from http.client import HTTPException
import sys
import time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener, urlopen

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://thearchivestv.github.io/app/'
AGENT = {'User-Agent': 'TheArchivesTV/1.0 (playlist availability)'}


def save(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), 'utf8')
    tmp.replace(path)


def previous():
    # A Pages artifact is not a commit. Recover last run's numbering and fallbacks.
    for name in ('live.json', 'guide.json'):
        path = ROOT / name
        old = json.loads(path.read_text('utf8'))
        try:
            with urlopen(Request(SITE + name, headers=AGENT), timeout=20) as response:
                data = json.loads(response.read(25000000))
            if name == 'live.json':
                if data['updated'] <= old['updated']:
                    continue
                assert data['channels'] and all(c['urls'] and c['programmes'] and
                    isinstance(c['no'], int) for c in data['channels'].values())
            else:
                assert data and all(k.startswith('s') and c['items'] and c['version']
                                    for k, c in data.items())
                for key, c in old.items():
                    if key in data and c['version'] > data[key]['version']:
                        data[key] = c
            save(path, data)
            print('Using published baseline:', name)
        except Exception as e:
            print(f'::warning::Using checked-in {name} baseline ({type(e).__name__})')


def public_url(url):
    u = urlsplit(url)
    if u.scheme != 'https' or u.username is not None or not u.hostname:
        return False
    ips = socket.getaddrinfo(u.hostname, u.port or 443, type=socket.SOCK_STREAM)
    return bool(ips) and all(ipaddress.ip_address(i[4][0]).is_global for i in ips)


class PublicRedirects(HTTPRedirectHandler):
    max_redirections = 3

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if public_url(newurl):
            return super().redirect_request(req, fp, code, msg, headers, newurl)
        return None


def available(url):
    try:
        if public_url(url):
            with build_opener(PublicRedirects).open(Request(url, headers=AGENT), timeout=5) as response:
                return response.read(128).decode('utf-8-sig', 'ignore').lstrip().startswith('#EXTM3U')
    except (OSError, ValueError, HTTPException):
        pass
    return False


def check():
    path = ROOT / 'live.json'
    data = json.loads(path.read_text('utf8'))
    channels = data['channels']
    if not channels or len({c['no'] for c in channels.values()}) != len(channels):
        raise ValueError('Invalid channel list or duplicate numbers')
    urls = list(dict.fromkeys(u for c in channels.values() for u in c['urls']))
    with ThreadPoolExecutor(max_workers=12) as pool:
        health = dict(zip(urls, pool.map(available, urls)))
    working = 0
    for c in channels.values():
        # Do not drop geo-restricted streams based on the runner's location.
        c['urls'].sort(key=lambda u: not health[u])
        working += int(health[c['urls'][0]])
    data['checked'] = int(time.time())
    save(path, data)
    print(f'{working}/{len(channels)} channels returned an HLS playlist from this region')


if __name__ == '__main__':
    {'previous': previous, 'check': check}[sys.argv[1]]()
