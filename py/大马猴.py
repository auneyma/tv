# -*- coding: utf-8 -*-
# 大马猴影视（2026-12-05 修复版）：站方要求 /api.php 请求带
# x-aid/x-ave/x-time/x-nonc/x-sign(SHA256) 签名头，已按前端 bundle 补上；
# 分类改用 type_name 传参（type_id 已失效）。
import sys
sys.path.append('..')

import json
import re
import time
import os
import hashlib
from urllib.parse import urlencode, quote
from html.parser import HTMLParser
from base.spider import Spider

_SIGN_APP_ID = 'cde75dbd61ce274e07e8ce29'
_SIGN_FINGER = '505a0e62069a061e07698eb4b6327d88'
_SIGN_SECRET = '9b1fccddb6f8e1b385de7e6e736e050144a7f3a208130fff'
_SIGN_VERSION = '1'
_SIGN_CLIENT = 'YOUR_PUBLIC_CLIENT_ID'

_UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
       '(KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36')

_TYPE_NAME = {'23': '电影', '22': '剧集', '24': '动漫', '25': '综艺'}
_NAME_BY_NAME = {'电影': '23', '剧集': '22', '动漫': '24', '综艺': '25'}

class _HTMLTextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self._text = []

    def handle_data(self, data):
        self._text.append(data)

    def get_text(self):
        return ''.join(self._text)

class Spider(Spider):
    def __init__(self):
        self.host = 'https://dmhyy.com'
        self.classes = [
            {'type_id': '23', 'type_name': '电影'},
            {'type_id': '22', 'type_name': '剧集'},
            {'type_id': '24', 'type_name': '动漫'},
            {'type_id': '25', 'type_name': '综艺'},
        ]
        self.app_id = _SIGN_APP_ID
        self.finger = _SIGN_FINGER
        self.secret = _SIGN_SECRET
        self.ver = _SIGN_VERSION

    def init(self, extend=''):
        try:
            if extend:
                if isinstance(extend, dict):
                    ext = extend
                else:
                    text = str(extend).strip()
                    ext = json.loads(text) if text.startswith('{') else {'site': text}
                site = ext.get('site') or ext.get('host') or ''
                if site:
                    self.host = str(site).split(',')[0].strip().rstrip('/')
                self.app_id = ext.get('appId') or ext.get('aid') or self.app_id
                self.finger = ext.get('finger') or self.finger
                self.secret = ext.get('secretKey') or ext.get('sk') or self.secret
                self.ver = str(ext.get('appVersion') or ext.get('v') or self.ver)
        except Exception:
            pass
        return None

    def _ensure_ready(self):
        if not getattr(self, 'host', ''):
            self.host = 'https://dmhyy.com'
        self.host = self.host.rstrip('/')

    def getName(self):
        return '大马猴影视'

    def destroy(self):
        pass

    def isVideoFormat(self, url):
        return bool(re.search(r'\.(m3u8|mp4|flv|mkv|avi)(\?|#|$|\s)', str(url or ''), re.I))

    def manualVideoCheck(self):
        return False

    def localProxy(self, param):
        return None

    def _sign_headers(self, referer=''):
        self._ensure_ready()
        ts = str(int(time.time() * 1000))
        nonce = os.urandom(16).hex()
        raw = '&'.join([
            'finger=' + str(self.finger),
            'id=' + str(self.app_id),
            'nonce=' + nonce,
            'sk=' + str(self.secret),
            'time=' + ts,
            'v=' + str(self.ver),
        ])
        sign = hashlib.sha256(raw.encode('utf-8')).hexdigest().upper()
        return {
            'User-Agent': _UA,
            'Accept': 'application/json, text/plain, */*',
            'Accept-Language': 'zh-CN,zh;q=0.9',
            'Referer': referer or (self.host + '/'),
            'x-platform': 'web',
            'X-Client': _SIGN_CLIENT,
            'x-aid': str(self.app_id),
            'x-ave': str(self.ver),
            'x-time': ts,
            'x-nonc': nonce,
            'x-sign': sign,
        }

    def _api_get(self, path, params=None, referer=''):
        self._ensure_ready()
        params = params or {}
        qs = urlencode(params, doseq=True)
        url = self.host + path + (('?' + qs) if qs else '')
        try:
            r = self.fetch(url, headers=self._sign_headers(referer), timeout=12)
            text = getattr(r, 'text', '') or getattr(r, 'content', b'')
            if isinstance(text, bytes):
                text = text.decode('utf-8', errors='ignore')
            if not text:
                return {}
            j = json.loads(text)
            if isinstance(j, dict) and j.get('code') not in (None, 200, 0):
                return j
            return j
        except Exception:
            return {}

    def _abs(self, url):
        u = str(url or '').strip()
        if not u:
            return ''
        if u.startswith('//'):
            return 'https:' + u
        if u.startswith('/'):
            return self.host + u
        return u

    def _clean_text(self, s):
        s = str(s or '')
        s = re.sub(r'<[^>]+>', ' ', s)
        s = s.replace('&nbsp;', ' ')
        return re.sub(r'\s+', ' ', s).strip()

    def _html2text(self, html):
        try:
            p = _HTMLTextExtractor()
            p.feed(str(html or ''))
            return self._clean_text(p.get_text())
        except Exception:
            return self._clean_text(html)

    def _as_list(self, data):
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            for k in ('data', 'list', 'items', 'records', 'rows', 'vod_list'):
                v = data.get(k)
                if isinstance(v, list):
                    return v
                if isinstance(v, dict):
                    vv = self._as_list(v)
                    if vv:
                        return vv
        return []

    def _join(self, v):
        if isinstance(v, list):
            return ','.join([str(x) for x in v if x])
        return str(v or '')

    def _vod_item(self, item):
        if not isinstance(item, dict):
            return None
        vid = item.get('vod_id') or item.get('id') or item.get('vodId')
        name = item.get('vod_name') or item.get('name') or item.get('title')
        if not vid or not name:
            return None
        return {
            'vod_id': str(vid),
            'vod_name': self._clean_text(name),
            'vod_pic': self._abs(item.get('vod_pic') or item.get('pic') or item.get('cover') or ''),
            'vod_remarks': str(item.get('vod_remarks') or item.get('remarks')
                              or item.get('vod_douban_score') or item.get('vod_year') or ''),
            'vod_year': str(item.get('vod_year') or ''),
            'type_name': self._clean_text(item.get('type_name') or self._join(item.get('vod_class'))),
        }

    def _vod_list(self, data):
        arr = self._as_list(data)
        out, seen = [], set()
        for item in arr:
            v = self._vod_item(item)
            if not v or v['vod_id'] in seen:
                continue
            seen.add(v['vod_id'])
            out.append(v)
        return out

    def homeContent(self, filter):
        return {'class': self.classes, 'filters': {}}

    def homeVideoContent(self):
        self._ensure_ready()
        j = self._api_get('/api.php/web/index/home', referer=self.host + '/')
        data = j.get('data') if isinstance(j, dict) else None
        merged = []
        if isinstance(data, dict):
            for key in ('recommend', 'webCarouselVideos', 'appCarouselVideos'):
                v = data.get(key)
                if isinstance(v, list):
                    merged.extend(v)
        videos = self._vod_list(merged)
        if not videos:
            videos = self._vod_list(self._api_get('/api.php/web/filter/vod', {
                'type_name': '电影', 'page': '1', 'sort': 'hits'
            }, self.host + '/'))
        return {'list': videos}

    def _resolve_type(self, tid):
        t = str(tid or '').strip()
        if t in _TYPE_NAME:
            return _TYPE_NAME[t], t
        if t in _NAME_BY_NAME:
            return t, _NAME_BY_NAME[t]
        legacy = {'1': '23', '2': '22', '3': '24', '4': '25'}
        if t in legacy:
            return _TYPE_NAME[legacy[t]], legacy[t]
        for name, nid in _NAME_BY_NAME.items():
            if name and name in t:
                return name, nid
        return '', t

    def _fetch_category(self, type_name, type_id, page, sort):
        params = {'page': str(page), 'sort': sort or 'hits'}
        if type_name:
            params['type_name'] = type_name
        elif type_id:
            params['type_id'] = str(type_id)
        j = self._api_get('/api.php/web/filter/vod', params,
                          self.host + '/type/' + str(type_id or ''))
        arr = self._as_list(j)
        if not arr and type_id:
            j2 = self._api_get('/api.php/web/filter/vod', {
                'type_id': str(type_id), 'page': str(page), 'sort': sort or 'hits'
            }, self.host + '/type/' + str(type_id))
            if self._as_list(j2):
                return j2
        return j

    def categoryContent(self, tid, pg, filter, extend):
        self._ensure_ready()
        page = str(pg or '1')
        sort = 'hits'
        if isinstance(extend, dict):
            sort = extend.get('sort') or extend.get('by') or sort

        type_name, type_id = self._resolve_type(tid)
        j = self._fetch_category(type_name, type_id, page, sort)
        arr = self._as_list(j)
        videos = self._vod_list(arr)

        if type_name:
            mixed = any(v.get('type_name') and type_name not in v.get('type_name') for v in videos)
            if mixed:
                hit = [v for v in videos if type_name in (v.get('type_name') or '')]
                if hit:
                    videos = hit

        try:
            cur_page = int(page)
        except Exception:
            cur_page = 1
        limit = len(arr) if arr else len(videos)
        pagecount = cur_page + (1 if (len(arr) >= 18) else 0)
        total = pagecount * (limit or 24)
        return {
            'list': videos,
            'page': cur_page,
            'pagecount': pagecount,
            'limit': limit or 24,
            'total': total,
        }

    def searchContent(self, key, quick, pg='1'):
        self._ensure_ready()
        wd = str(key or '').strip()
        page = str(pg or '1')
        if not wd:
            return {'list': [], 'page': int(page)}
        j = self._api_get('/api.php/web/search/index', {'wd': wd, 'page': page, 'limit': '15'},
                          self.host + '/search?keyword=' + quote(wd))
        videos = self._vod_list(j)
        try:
            cur = int(j.get('page') or page) if isinstance(j, dict) else int(page)
        except Exception:
            cur = int(page)
        return {'list': videos, 'page': cur}

    def _detail(self, vid):
        j = self._api_get('/api.php/web/vod/get_detail', {'vod_id': str(vid)},
                          self.host + '/play/' + str(vid))
        arr = self._as_list(j)
        return arr[0] if arr else {}

    def _aggregate(self, vid):
        for path in ('/api.php/web/internal/search_aggregate', '/api.php/web/search_aggregate'):
            j = self._api_get(path, {'vod_id': str(vid)}, self.host + '/play/' + str(vid))
            arr = self._as_list(j)
            if arr:
                return arr
        return []

    def _line_rank(self, src):
        name = str(src.get('site_name') or src.get('external_display_name') or '').lower()
        code = str(src.get('vod_play_from') or src.get('external_play_from') or '').lower()
        url = str(src.get('vod_play_url') or '')
        if not re.search(r'\.(m3u8|mp4|flv)(\?|#|$|\s)', url, re.I):
            return 50
        if '暴风' in name or 'bfzy' in code:
            return 1
        if '极速' in name or 'jsm3u8' in code:
            return 2
        if '爱坤' in name or 'ikm3u8' in code:
            return 3
        if '如意' in name or 'rym3u8' in code:
            return 4
        if '量子' in name or 'lzm3u8' in code:
            return 5
        return 10

    def _build_sources(self, vid, detail):
        sources, seen = [], set()

        def add(name, play_url):
            name = self._clean_text(name or '') or '线路'
            play_url = str(play_url or '').strip()
            if not play_url:
                return
            key = play_url[:120]
            if key in seen:
                return
            seen.add(key)
            sources.append((name, play_url))

        agg = self._aggregate(vid)
        if agg:
            for src in sorted(agg, key=self._line_rank):
                play_url = str(src.get('vod_play_url') or '').strip()
                if not play_url or not re.search(r'\.(m3u8|mp4|flv)(\?|#|$|\s)', play_url, re.I):
                    continue
                name = (src.get('external_display_name') or src.get('site_name')
                        or src.get('external_play_from') or src.get('vod_play_from') or '线路')
                add(name, play_url)
                if len(sources) >= 6:
                    break

        if len(sources) < 2:
            pf = str(detail.get('vod_play_from') or '')
            pu = str(detail.get('vod_play_url') or '')
            if pf and pu and re.search(r'\.(m3u8|mp4|flv)', pu, re.I):
                froms = pf.split('$$$')
                urls = pu.split('$$$')
                for idx, f in enumerate(froms):
                    u = urls[idx] if idx < len(urls) else ''
                    if u and re.search(r'\.(m3u8|mp4|flv)(\?|#|$|\s)', u, re.I):
                        add(f, u)
                    if len(sources) >= 6:
                        break

        if not sources:
            pf = str(detail.get('vod_play_from') or '')
            pu = str(detail.get('vod_play_url') or '')
            if pf and pu:
                froms = pf.split('$$$')
                urls = pu.split('$$$')
                for idx, f in enumerate(froms[:3]):
                    u = urls[idx] if idx < len(urls) else ''
                    if u:
                        add(f, u)
        return sources

    def detailContent(self, ids):
        self._ensure_ready()
        if not ids:
            return {'list': []}
        vid = str(ids[0] if isinstance(ids, list) else ids)
        detail = self._detail(vid)

        if not detail:
            agg = self._aggregate(vid)
            if not agg:
                return {'list': []}
            detail = agg[0]

        sources = self._build_sources(vid, detail)
        vod = {
            'vod_id': vid,
            'vod_name': self._clean_text(detail.get('vod_name') or ''),
            'vod_pic': self._abs(detail.get('vod_pic') or ''),
            'vod_remarks': str(detail.get('vod_remarks') or ''),
            'type_name': self._clean_text(detail.get('type_name') or self._join(detail.get('vod_class'))),
            'vod_year': str(detail.get('vod_year') or ''),
            'vod_area': self._clean_text(self._join(detail.get('vod_area'))),
            'vod_actor': self._clean_text(detail.get('vod_actor') or ''),
            'vod_director': self._clean_text(detail.get('vod_director') or ''),
            'vod_content': self._html2text(detail.get('vod_content') or ''),
            'vod_play_from': '$$$'.join([x[0] for x in sources]),
            'vod_play_url': '$$$'.join([x[1] for x in sources]),
        }
        out = {'list': [vod]}
        out['vod_name'] = vod['vod_name']
        out['vod_play_from'] = vod['vod_play_from']
        out['vod_play_url'] = vod['vod_play_url']
        return out

    def playerContent(self, flag, id, vipFlags):
        self._ensure_ready()
        url = str(id or '').strip()
        if not url:
            return {'parse': 0, 'url': ''}
        if url.startswith('http') and self.isVideoFormat(url):
            return {
                'parse': 0,
                'jx': 0,
                'url': url,
                'header': {'User-Agent': _UA, 'Referer': self.host + '/'},
            }
        if re.search(r'(v\.qq\.com|youku\.com|iqiyi\.com|mgtv\.com|bilibili\.com)', url, re.I):
            return {'parse': 1, 'jx': 1, 'url': url}
        return {'parse': 1, 'jx': 1, 'url': url}
