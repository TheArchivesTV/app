'''Australian free-to-air channels tested with the web player.'''
import gzip
import json
import re
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from urllib.parse import urljoin
from urllib.request import Request, build_opener

from maintenance import ROOT, PublicRedirects, public_url, save

BASE = 'https://i.mjh.nz/au/Sydney/'
ORIGIN = 'https://thearchivestv.github.io'
PREFIX = 'freeview:'
# Exact playlist IDs only. Never match a regional feed by display name.
CHANNELS = {
    'abc-news': ('ABC NEWS', 'news'),
    'abc-me': ('ABC Entertains', 'entertainment'),
    'abc-kids': ('ABC Kids', 'kids'),
    'channel-9-nsw': ('Channel 9 Sydney', 'general'),
    'gem-nsw': ('9Gem Sydney', 'entertainment'),
    'go-nsw': ('9Go! Sydney', 'entertainment'),
    'life-nsw': ('9Life Sydney', 'entertainment'),
    'rush-nsw': ('9Rush Sydney', 'entertainment'),
    'channel-9-newcastle': ('Channel 9 Newcastle', 'general'),
    'channel-9-lismore': ('Channel 9 Lismore', 'general'),
}


def read(url, playlist=False):
    if not public_url(url):
        raise ValueError('Invalid public URL')
    req = Request(url, headers={'Origin': ORIGIN} if playlist else {})
    with build_opener(PublicRedirects).open(req, timeout=7) as response:
        if playlist and response.headers.get('Access-Control-Allow-Origin') not in ('*', ORIGIN):
            raise ValueError('Missing browser access')
        return response.geturl(), response.read(3000000).decode('utf-8-sig')


def playable(url):
    try:
        base, body = read(url, True)
        if not body.startswith('#EXTM3U'):
            return False
        if '#EXT-X-STREAM-INF:' in body:
            child = next(x for x in body.splitlines() if x and not x.startswith('#'))
            _, body = read(urljoin(base, child), True)
        return body.startswith('#EXTM3U') and '#EXTINF:' in body and '#EXT-X-ENDLIST' not in body
    except Exception:
        return False


def listings(now):
    with build_opener(PublicRedirects).open(BASE + 'epg.xml.gz', timeout=25) as response:
        with gzip.GzipFile(fileobj=response) as stream:
            root = ET.fromstring(stream.read(32000000))
    rows = {'mjh-' + key: set() for key in CHANNELS}
    for event in root.iter('programme'):
        key = event.get('channel')
        title = (event.findtext('title') or '').strip()
        if key not in rows or not title:
            continue
        try:
            start, end = (int(datetime.strptime(event.attrib[k], '%Y%m%d%H%M%S %z').timestamp())
                          for k in ('start', 'stop'))
        except (KeyError, ValueError):
            continue
        if start < end and end > now and start < now + 48*3600:
            rows[key].add((start, end, title))
    return rows


def refresh(old, now):
    result = {}
    for key in CHANNELS:
        uid = PREFIX + 'mjh-' + key
        if uid in old and any(a <= now < b for a, b, _ in old[uid]['programmes']):
            result[uid] = dict(old[uid])
    try:
        playlist = read(BASE + 'raw-tv.m3u8')[1]
        rows = listings(now)
    except Exception as exc:
        print('Australian guide unavailable', type(exc).__name__)
        return result
    feeds = {}
    for block in playlist.split('#EXTINF:')[1:]:
        match = re.search(r'tvg-id="([^"]+)"', block.splitlines()[0])
        if not match or match[1] not in rows:
            continue
        url = block.strip().splitlines()[-1]
        key = match[1][4:]
        if url in (f'https://i.mjh.nz/.r/{key}.m3u8', f'https://c.mjh.nz/{key}.m3u8'):
            feeds[match[1]] = url
    with ThreadPoolExecutor(5) as pool:
        for tid, ok in zip(feeds, pool.map(playable, feeds.values())):
            programmes = []
            for row in sorted(rows[tid]):
                if not programmes or row[0] >= programmes[-1][1]:
                    programmes.append(row)
            if not programmes or programmes[0][0] > now:
                continue
            uid = PREFIX + tid
            # Overseas runners may be geo-blocked. Only renew a previously
            # tested URL when its exact ID and current listing still agree.
            if not ok and old.get(uid, {}).get('urls') != [feeds[tid]]:
                continue
            name, genre = CHANNELS[tid[4:]]
            result[uid] = dict(name=name, country='au', urls=[feeds[tid]], genres=[genre],
                               xmltv=tid, sources=['Matt Huisman'], epg='Australian XMLTV',
                               programmes=programmes)
    print('Australian Freeview feeds with current listings:', len(result))
    return result


if __name__ == '__main__':
    path = ROOT / 'live.json'
    guide = json.loads(path.read_text('utf8'))
    old = guide['channels']
    fresh = refresh(old, int(time.time()))
    taken = {c['no'] for k, c in old.items() if not k.startswith(PREFIX) or k in fresh}
    nums = (i for i in range(201, 10000) if i not in taken)
    lineup = {k: c for k, c in old.items() if not k.startswith(PREFIX)}
    for key, channel in fresh.items():
        channel['no'] = old[key]['no'] if key in old else next(nums)
        print(channel['no'], channel['name'], len(channel['programmes']))
        lineup[key] = channel
    guide['channels'] = lineup
    save(path, guide)
