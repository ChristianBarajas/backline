"""MusicBrainz artist lookup: metadata, not booking or popularity evidence."""
import json
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query

router = APIRouter(prefix='/research', tags=['Research'])
BASE = 'https://musicbrainz.org/ws/2/artist/'
LOCK = threading.Lock()
CACHE = {}
NEXT_REQUEST = 0.0


def fetch_artists(query, limit):
    global NEXT_REQUEST
    key = (query, limit)
    with LOCK:
        now = time.monotonic()
        cached = CACHE.get(key)
        if cached and now - cached[0] < 3600:
            return dict(cached[1], cached=True)
        if now < NEXT_REQUEST:
            time.sleep(NEXT_REQUEST - now)
        url = BASE + '?' + urllib.parse.urlencode({'query': query, 'fmt': 'json', 'limit': limit})
        request = urllib.request.Request(url, headers={'User-Agent': os.getenv('BACKLINE_USER_AGENT', 'Backline/0.5 (https://arveth.dev)'), 'Accept': 'application/json'})
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                data = json.load(response)
            if not isinstance(data, dict) or not isinstance(data.get('artists'), list):
                raise ValueError('Missing artist results')
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 503):
                raise HTTPException(503, 'MusicBrainz is busy or rate limiting requests. Try again later.', headers={'Retry-After': '60'}) from exc
            raise HTTPException(502, 'MusicBrainz rejected the request.') from exc
        except (urllib.error.URLError, TimeoutError, ValueError, OSError) as exc:
            raise HTTPException(502, 'MusicBrainz could not provide usable artist data.') from exc
        finally:
            NEXT_REQUEST = time.monotonic() + 1.1
        artists = []
        for item in data['artists']:
            if not isinstance(item, dict) or not item.get('id'):
                continue
            artists.append({'id': item['id'], 'name': item.get('name'), 'type': item.get('type'),
                            'area': (item.get('area') or {}).get('name'),
                            'begin_area': (item.get('begin-area') or {}).get('name'),
                            'description': item.get('disambiguation'),
                            'tags': [t['name'] for t in item.get('tags', []) if isinstance(t, dict) and 'name' in t],
                            'formed': (item.get('life-span') or {}).get('begin'),
                            'search_score': item.get('score'), 'monthly_listeners': None,
                            'instagram_followers': None, 'availability': None,
                            'source_url': 'https://musicbrainz.org/artist/' + item['id']})
        result = {'source': 'MusicBrainz', 'source_query': query, 'retrieved_at': datetime.now(timezone.utc).isoformat(), 'cached': False, 'artists': artists, 'total_matches': data.get('count'), 'limitations': 'Community-supplied metadata; search score is relevance, not popularity or booking fit. Availability and audience metrics are unknown.'}
        if len(CACHE) >= 128:
            CACHE.pop(next(iter(CACHE)))
        CACHE[key] = (time.monotonic(), result)
        return result


def quoted(value):
    return '"' + value.strip().replace('\\', '\\\\').replace('"', '\\"') + '"'


@router.get('/artists')
def search_artists(name: str = Query(..., min_length=1, max_length=120), limit: int = Query(5, ge=1, le=20)):
    if not name.strip():
        raise HTTPException(422, 'Artist name cannot be blank.')
    return fetch_artists('artist:' + quoted(name), limit)


@router.get('/discover')
def discover_artists(genre: str = Query(..., min_length=1, max_length=100), area: str = Query(..., min_length=1, max_length=100), limit: int = Query(10, ge=1, le=20)):
    if not genre.strip() or not area.strip():
        raise HTTPException(422, 'Genre and area cannot be blank.')
    query = 'tag:' + quoted(genre) + ' AND type:group AND (area:' + quoted(area) + ' OR beginarea:' + quoted(area) + ')'
    result = fetch_artists(query, limit)
    return dict(result, artists=[a for a in result['artists'] if a['type'] == 'Group' and a['name'] != 'Various Artists'])
