import json, os, re, socket, threading, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
import requests
import urllib3.util.connection as urllib3_cn

# Force IPv4 DNS resolution so Windows IPv6 AAAA timeouts do not stall TLS handshakes
urllib3_cn.allowed_gai_family = lambda: socket.AF_INET

ROOT = r'd:\3rd sem\default word doc\vibe c tests\my first ever project\chronicles-of-civilization-fixed (1)\chronicles-of-civilization'
UA = 'ChroniclesOfCivilization/2.0 (historical-atlas-enrichment; mailto:research@chronicles.local)'

_tls = threading.local()
def get_session():
    s = getattr(_tls, 'session', None)
    if s is None:
        s = requests.Session()
        s.headers.update({'User-Agent': UA})
        _tls.session = s
    return s

def load_json(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return json.load(f)

def save_json(rel, data):
    path = os.path.join(ROOT, rel)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, path)

def sparql_post(query, label='sparql'):
    s = get_session()
    for attempt in range(4):
        try:
            r = s.post(
                'https://query.wikidata.org/sparql',
                data={'query': query, 'format': 'json'},
                headers={'Accept': 'application/sparql-results+json'},
                timeout=(10, 40),
            )
            if r.status_code == 200:
                return r.json().get('results', {}).get('bindings', [])
            if r.status_code in (429, 502, 503, 504):
                time.sleep(2.0 * (attempt + 1))
                continue
            print(f'  [{label}] HTTP {r.status_code}', flush=True)
            return []
        except Exception as e:
            if attempt == 3:
                print(f'  [{label}] ERR {e}', flush=True)
                return []
            time.sleep(1.5 * (attempt + 1))
    return []

def val_str(row, key):
    return row.get(key, {}).get('value') or ''

def split_pipe(s, limit=6):
    if not s:
        return []
    out = []
    seen = set()
    for part in s.split('|'):
        t = part.strip()
        if t and t not in seen and not re.match(r'^Q\d+$', t):
            seen.add(t)
            out.append(t)
            if len(out) >= limit:
                break
    return out

def commons_name_from_url(u):
    if not u:
        return None
    if 'Special:FilePath/' in u:
        return urllib.parse.unquote(u.split('Special:FilePath/', 1)[1])
    if '/wiki/File:' in u:
        return urllib.parse.unquote(u.split('/wiki/File:', 1)[1])
    return None

def query_polities_sparql(qids):
    qlist = sorted({q for q in qids if q and re.match(r'^Q\d+$', q)})
    chunks = [qlist[i:i+120] for i in range(0, len(qlist), 120)]
    out = {}
    def run_chunk(chunk):
        vals = ' '.join(f'wd:{q}' for q in chunk)
        q = f"""SELECT ?item ?itemDesc ?enwiki
  (SAMPLE(?flag) AS ?flagUrl) (SAMPLE(?arms) AS ?armsUrl) (SAMPLE(?seal) AS ?sealUrl)
  (GROUP_CONCAT(DISTINCT ?capL; separator="|") AS ?caps)
  (GROUP_CONCAT(DISTINCT ?govL; separator="|") AS ?govs)
  (GROUP_CONCAT(DISTINCT ?relL; separator="|") AS ?rels)
  (GROUP_CONCAT(DISTINCT ?langL; separator="|") AS ?langs)
  (GROUP_CONCAT(DISTINCT ?precL; separator="|") AS ?precs)
  (GROUP_CONCAT(DISTINCT ?succL; separator="|") AS ?succs)
WHERE {{
  VALUES ?item {{ {vals} }}
  OPTIONAL {{ ?item wdt:P41 ?flag. }}
  OPTIONAL {{ ?item wdt:P94 ?arms. }}
  OPTIONAL {{ ?item wdt:P158 ?seal. }}
  OPTIONAL {{ ?item schema:description ?itemDesc FILTER(LANG(?itemDesc)="en") }}
  OPTIONAL {{ ?enwiki schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>. }}
  OPTIONAL {{ ?item wdt:P36 ?cap. ?cap rdfs:label ?capL FILTER(LANG(?capL)="en") }}
  OPTIONAL {{ ?item wdt:P122 ?gov. ?gov rdfs:label ?govL FILTER(LANG(?govL)="en") }}
  OPTIONAL {{ ?item wdt:P140 ?rel. ?rel rdfs:label ?relL FILTER(LANG(?relL)="en") }}
  OPTIONAL {{ ?item wdt:P37 ?lang. ?lang rdfs:label ?langL FILTER(LANG(?langL)="en") }}
  OPTIONAL {{ ?item wdt:P1365|wdt:P155 ?prec. ?prec rdfs:label ?precL FILTER(LANG(?precL)="en") }}
  OPTIONAL {{ ?item wdt:P1366|wdt:P156 ?succ. ?succ rdfs:label ?succL FILTER(LANG(?succL)="en") }}
}} GROUP BY ?item ?itemDesc ?enwiki"""
        return sparql_post(q, 'polities')

    done = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(run_chunk, c) for c in chunks]
        for fut in as_completed(futs):
            for row in fut.result():
                qid = val_str(row, 'item').rsplit('/', 1)[-1]
                if not qid:
                    continue
                cur = out.setdefault(qid, {
                    'desc': '', 'enwiki': '', 'flag': None, 'arms': None, 'seal': None,
                    'caps': [], 'govs': [], 'rels': [], 'langs': [], 'precs': [], 'succs': []
                })
                if not cur['desc']: cur['desc'] = val_str(row, 'itemDesc')
                if not cur['enwiki']: cur['enwiki'] = val_str(row, 'enwiki')
                if not cur['flag']: cur['flag'] = commons_name_from_url(val_str(row, 'flagUrl'))
                if not cur['arms']: cur['arms'] = commons_name_from_url(val_str(row, 'armsUrl'))
                if not cur['seal']: cur['seal'] = commons_name_from_url(val_str(row, 'sealUrl'))
                for k_dst, k_src in [('caps','caps'),('govs','govs'),('rels','rels'),('langs','langs'),('precs','precs'),('succs','succs')]:
                    for v in split_pipe(val_str(row, k_src), 6):
                        if v not in cur[k_dst]:
                            cur[k_dst].append(v)
            done += 1
            print(f'  [polities SPARQL] {done}/{len(chunks)} batches ({len(out)} QIDs)', flush=True)
    return out

def query_dynasties_sparql(qids):
    qlist = sorted({q for q in qids if q and re.match(r'^Q\d+$', q)})
    chunks = [qlist[i:i+150] for i in range(0, len(qlist), 150)]
    out = {}
    def run_chunk(chunk):
        vals = ' '.join(f'wd:{q}' for q in chunk)
        q = f"""SELECT ?item ?itemDesc ?enwiki
  (SAMPLE(?arms) AS ?armsUrl) (SAMPLE(?seal) AS ?sealUrl) (SAMPLE(?flag) AS ?flagUrl)
  (GROUP_CONCAT(DISTINCT ?fL; separator="|") AS ?founders)
  (GROUP_CONCAT(DISTINCT ?cL; separator="|") AS ?countries)
WHERE {{
  VALUES ?item {{ {vals} }}
  OPTIONAL {{ ?item wdt:P94 ?arms. }}
  OPTIONAL {{ ?item wdt:P158 ?seal. }}
  OPTIONAL {{ ?item wdt:P41 ?flag. }}
  OPTIONAL {{ ?item schema:description ?itemDesc FILTER(LANG(?itemDesc)="en") }}
  OPTIONAL {{ ?enwiki schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>. }}
  OPTIONAL {{ ?item wdt:P112 ?f. ?f rdfs:label ?fL FILTER(LANG(?fL)="en") }}
  OPTIONAL {{ ?item wdt:P17 ?c. ?c rdfs:label ?cL FILTER(LANG(?cL)="en") }}
}} GROUP BY ?item ?itemDesc ?enwiki"""
        return sparql_post(q, 'dynasties')

    with ThreadPoolExecutor(max_workers=4) as ex:
        for rows in ex.map(run_chunk, chunks):
            for row in rows:
                qid = val_str(row, 'item').rsplit('/', 1)[-1]
                if not qid:
                    continue
                cur = out.setdefault(qid, {'desc': '', 'enwiki': '', 'arms': None, 'seal': None, 'flag': None, 'founders': [], 'countries': []})
                if not cur['desc']: cur['desc'] = val_str(row, 'itemDesc')
                if not cur['enwiki']: cur['enwiki'] = val_str(row, 'enwiki')
                if not cur['arms']: cur['arms'] = commons_name_from_url(val_str(row, 'armsUrl'))
                if not cur['seal']: cur['seal'] = commons_name_from_url(val_str(row, 'sealUrl'))
                if not cur['flag']: cur['flag'] = commons_name_from_url(val_str(row, 'flagUrl'))
                cur['founders'] = list(dict.fromkeys(cur['founders'] + split_pipe(val_str(row, 'founders'), 4)))
                cur['countries'] = list(dict.fromkeys(cur['countries'] + split_pipe(val_str(row, 'countries'), 4)))
    print(f'  [dynasties SPARQL] {len(out)} QIDs resolved', flush=True)
    return out

def query_wars_sparql(qids):
    qlist = sorted({q for q in qids if q and re.match(r'^Q\d+$', q)})
    chunks = [qlist[i:i+150] for i in range(0, len(qlist), 150)]
    out = {}
    def run_chunk(chunk):
        vals = ' '.join(f'wd:{q}' for q in chunk)
        q = f"""SELECT ?item ?itemDesc ?enwiki
  (GROUP_CONCAT(DISTINCT ?pL; separator="|") AS ?parts)
  (GROUP_CONCAT(DISTINCT ?locL; separator="|") AS ?locs)
WHERE {{
  VALUES ?item {{ {vals} }}
  OPTIONAL {{ ?item schema:description ?itemDesc FILTER(LANG(?itemDesc)="en") }}
  OPTIONAL {{ ?enwiki schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>. }}
  OPTIONAL {{ ?item wdt:P710 ?p. ?p rdfs:label ?pL FILTER(LANG(?pL)="en") }}
  OPTIONAL {{ ?item wdt:P276 ?loc. ?loc rdfs:label ?locL FILTER(LANG(?locL)="en") }}
}} GROUP BY ?item ?itemDesc ?enwiki"""
        return sparql_post(q, 'wars')

    with ThreadPoolExecutor(max_workers=4) as ex:
        for rows in ex.map(run_chunk, chunks):
            for row in rows:
                qid = val_str(row, 'item').rsplit('/', 1)[-1]
                if not qid:
                    continue
                cur = out.setdefault(qid, {'desc': '', 'enwiki': '', 'parts': [], 'locs': []})
                if not cur['desc']: cur['desc'] = val_str(row, 'itemDesc')
                if not cur['enwiki']: cur['enwiki'] = val_str(row, 'enwiki')
                cur['parts'] = list(dict.fromkeys(cur['parts'] + split_pipe(val_str(row, 'parts'), 12)))
                cur['locs'] = list(dict.fromkeys(cur['locs'] + split_pipe(val_str(row, 'locs'), 6)))
    print(f'  [wars SPARQL] {len(out)} QIDs resolved', flush=True)
    return out

def norm_wp_title(title_or_url):
    if not title_or_url:
        return None
    t = title_or_url.strip()
    if 'wikipedia.org/wiki/' in t:
        t = urllib.parse.unquote(t.split('wikipedia.org/wiki/', 1)[1])
    t = t.split('#')[0].replace('_', ' ').strip()
    return t or None

def wp_batch_lookup(id_to_title):
    """Batch fetch English Wikipedia extracts + descriptions + QIDs using 20 titles per Action API call."""
    results = {}
    items = [(eid, norm_wp_title(t)) for eid, t in id_to_title.items() if norm_wp_title(t)]
    title_to_ids = {}
    for eid, t in items:
        title_to_ids.setdefault(t, []).append(eid)
    unique_titles = list(title_to_ids.keys())
    chunks = [unique_titles[i:i+20] for i in range(0, len(unique_titles), 20)]

    def pull(chunk):
        s = get_session()
        params = {
            'action': 'query',
            'prop': 'extracts|description|info|pageprops',
            'exintro': '1',
            'explaintext': '1',
            'exsentences': '5',
            'inprop': 'url',
            'ppprop': 'wikibase_item|disambiguation',
            'redirects': '1',
            'titles': '|'.join(chunk),
            'format': 'json',
        }
        for attempt in range(3):
            try:
                r = s.get('https://en.wikipedia.org/w/api.php', params=params, timeout=(8, 22))
                if r.status_code == 200:
                    return (chunk, r.json())
                if r.status_code == 429:
                    time.sleep(1.5 * (attempt + 1))
                    continue
                return (chunk, None)
            except Exception:
                time.sleep(0.5 * (attempt + 1))
        return (chunk, None)

    done = 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(pull, c) for c in chunks]
        for fut in as_completed(futs):
            chunk, data = fut.result()
            done += 1
            if done % 15 == 0 or done == len(chunks):
                print(f'  [wp_batch] {done}/{len(chunks)} chunks', flush=True)
            if not data or 'query' not in data:
                continue
            qdata = data['query']
            norm_map = {n['from']: n['to'] for n in qdata.get('normalized', [])}
            redir_map = {rd['from']: rd['to'] for rd in qdata.get('redirects', [])}
            pages_by_title = {}
            for page in qdata.get('pages', {}).values():
                if page.get('missing') is not None:
                    continue
                pp = page.get('pageprops') or {}
                if 'disambiguation' in pp:
                    continue
                ext = (page.get('extract') or '').strip()
                if not ext:
                    continue
                pages_by_title[page.get('title', '')] = {
                    'title': page.get('title'),
                    'description': page.get('description') or '',
                    'extract': ext,
                    'url': page.get('fullurl') or page.get('canonicalurl'),
                    'qid': pp.get('wikibase_item'),
                }
            for orig_title in chunk:
                t1 = norm_map.get(orig_title, orig_title)
                t2 = redir_map.get(t1, t1)
                res = pages_by_title.get(t2) or pages_by_title.get(t1) or pages_by_title.get(orig_title)
                if res:
                    for eid in title_to_ids.get(orig_title, []):
                        results[eid] = res
    return results

def commons_image_meta(filenames):
    out = {}
    unique = sorted({fn for fn in filenames if fn})
    if not unique:
        return out
    chunks = [unique[i:i+40] for i in range(0, len(unique), 40)]
    def pull(chunk):
        s = get_session()
        params = {
            'action': 'query',
            'titles': '|'.join(f'File:{fn}' for fn in chunk),
            'prop': 'imageinfo',
            'iiprop': 'url|extmetadata',
            'iiurlwidth': '180',
            'format': 'json',
        }
        for attempt in range(3):
            try:
                r = s.get('https://commons.wikimedia.org/w/api.php', params=params, timeout=(8, 22))
                if r.status_code == 200:
                    data = r.json()
                    m = {}
                    if 'query' in data:
                        norm_map = {n['to']: n['from'] for n in data['query'].get('normalized', [])}
                        for page in data['query'].get('pages', {}).values():
                            t = page.get('title', '')
                            orig = norm_map.get(t, t)
                            fn = orig.replace('File:', '', 1)
                            ii = (page.get('imageinfo') or [None])[0]
                            if ii and ii.get('url'):
                                ext = ii.get('extmetadata') or {}
                                lic = re.sub(r'<[^>]+>', '', (ext.get('LicenseShortName') or {}).get('value') or 'Wikimedia Commons').strip()
                                art = re.sub(r'<[^>]+>', '', (ext.get('Artist') or {}).get('value') or '').strip()
                                m[fn] = {
                                    'url': ii.get('url'),
                                    'thumbUrl': ii.get('thumburl') or ii.get('url'),
                                    'license': lic[:80] if lic else 'Wikimedia Commons',
                                    'artist': art[:120] if art else None,
                                }
                    return m
                time.sleep(0.7 * (attempt + 1))
            except Exception:
                time.sleep(0.6 * (attempt + 1))
        return {}

    done = 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        for m in ex.map(pull, chunks):
            out.update(m)
            done += 1
            if done % 8 == 0 or done == len(chunks):
                print(f'  [commons_meta] {done}/{len(chunks)} batches ({len(out)} media)', flush=True)
    return out

def main():
    print('=== STEP 1: POLITIES & FLAGS REGISTRY ===', flush=True)
    pols = load_json('public/data/cliopatria/polities.json')
    doss = load_json('public/data/polities/polity-dossiers.json')

    pol_qids = [p.get('wikidataId') for p in pols if p.get('wikidataId')]
    print(f'Querying {len(pol_qids)} polity QIDs via Wikidata SPARQL...', flush=True)
    wd_pols = query_polities_sparql(pol_qids)

    img_files = []
    for p in pols:
        info = wd_pols.get(p.get('wikidataId') or '')
        if not info:
            continue
        for k in ('flag', 'arms', 'seal'):
            if info.get(k):
                img_files.append(info[k])
    commons_meta = commons_image_meta(img_files)

    wp_targets = {}
    for p in pols:
        pid = p['id']
        d = doss.get(pid, {})
        ext = (d.get('extract') or '').strip()
        summ = (d.get('summary') or '').strip()
        if len(ext) < 40 or len(summ) < 12:
            info = wd_pols.get(p.get('wikidataId') or '')
            wp_targets[pid] = (info.get('enwiki') if info else None) or p.get('wikipedia') or p['name']
    print(f'Batch-fetching {len(wp_targets)} Wikipedia extracts for incomplete polities...', flush=True)
    wp_results = wp_batch_lookup(wp_targets)

    flags_registry = {}
    updated_pol_count = 0
    flags_with_verified_media = 0

    for p in pols:
        pid = p['id']
        q = p.get('wikidataId')
        info = wd_pols.get(q or '')
        d = doss.setdefault(pid, {
            'id': pid,
            'name': p['name'],
            'alternatives': [],
            'polityType': p.get('polityType') or 'polity',
            'region': p.get('region') or '',
            'startYear': p.get('startYear'),
            'endYear': p.get('endYear'),
            'maxAreaKm2': p.get('maxAreaKm2') or 0,
            'capitals': [],
            'government': [],
            'religions': [],
            'languages': [],
            'precededBy': [],
            'succeededBy': [],
            'summary': '',
            'extract': '',
            'wikipediaUrl': None,
            'sources': [],
        })

        changed = False
        if info:
            if not d.get('capitals') and info['caps']:
                d['capitals'] = info['caps'][:5]; changed = True
            if not d.get('government') and info['govs']:
                d['government'] = info['govs'][:4]; changed = True
            if not d.get('religions') and info['rels']:
                d['religions'] = info['rels'][:4]; changed = True
            if not d.get('languages') and info['langs']:
                d['languages'] = info['langs'][:5]; changed = True
            if not d.get('precededBy') and info['precs']:
                d['precededBy'] = info['precs'][:5]; changed = True
            if not d.get('succeededBy') and info['succs']:
                d['succeededBy'] = info['succs'][:5]; changed = True

            end_yr = p.get('endYear') or 0
            p41 = info.get('flag')
            p94 = info.get('arms')
            p158 = info.get('seal')
            chosen_fn = None
            chosen_kind = None
            # Historical period guard: do not assign post-medieval national flags to pre-1500 ancient/medieval states
            if p41 and (end_yr >= 1500 or any(kw in p41.lower() for kw in ('vexillum', 'banner', 'standard', 'roman', 'byzantine', 'imperial'))):
                chosen_fn, chosen_kind = p41, 'flag'
            elif p94:
                chosen_fn, chosen_kind = p94, 'coat_of_arms'
            elif p158:
                chosen_fn, chosen_kind = p158, 'seal'
            elif p41 and end_yr >= 1200:
                chosen_fn, chosen_kind = p41, 'flag'

            if chosen_fn and chosen_fn in commons_meta:
                meta = commons_meta[chosen_fn]
                flags_registry[pid] = {
                    'polityId': pid,
                    'curatedPolityId': p.get('curatedPolityId'),
                    'wikidataId': q,
                    'name': p['name'],
                    'polityType': p.get('polityType'),
                    'startYear': p.get('startYear'),
                    'endYear': p.get('endYear'),
                    'imageKind': chosen_kind,
                    'fileTitle': chosen_fn,
                    'imageUrl': meta['url'],
                    'thumbUrl': meta['thumbUrl'],
                    'artist': meta['artist'],
                    'license': meta['license'],
                    'sourceUrl': f'https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(chosen_fn)}',
                    'authenticity': 'documented_flag' if chosen_kind == 'flag' else 'historical_banner',
                }
                flags_with_verified_media += 1

        wp = wp_results.get(pid)
        if wp:
            if len((d.get('summary') or '').strip()) < 12 and wp.get('description'):
                d['summary'] = wp['description']; changed = True
            if len((d.get('extract') or '').strip()) < 40 and wp.get('extract'):
                d['extract'] = wp['extract']; changed = True
            if not d.get('wikipediaUrl') and wp.get('url'):
                d['wikipediaUrl'] = wp['url']; changed = True

        if not (d.get('summary') or '').strip():
            wd_desc = info.get('desc', '') if info else ''
            if wd_desc:
                d['summary'] = wd_desc; changed = True
            elif (d.get('extract') or '').strip():
                fs = d['extract'].split('. ')[0].strip()
                if len(fs) > 12:
                    d['summary'] = fs[:160] + ('.' if not fs.endswith('.') else ''); changed = True

        if d.get('extract') and (d.get('capitals') or d.get('government')):
            d['completenessLevel'] = 'Well Documented'
        elif d.get('extract'):
            d['completenessLevel'] = d.get('completenessLevel') or 'Partially Documented'

        if changed:
            updated_pol_count += 1

    for p in pols:
        cid = p.get('curatedPolityId')
        if cid and p['id'] in flags_registry and cid not in flags_registry:
            flags_registry[cid] = {**flags_registry[p['id']], 'polityId': cid}

    save_json('public/data/polities/polity-dossiers.json', doss)
    save_json('public/data/polities/polity-flags-registry.json', flags_registry)
    print(f'Polities updated: {updated_pol_count}, Verified Commons flag/seal entries: {flags_with_verified_media}', flush=True)

    print('\n=== STEP 2: DYNASTIES (415) ===', flush=True)
    dynasties = load_json('public/data/rulers/dynasties-index.json')
    dyn_qids = [d.get('wikidataId') for d in dynasties if d.get('wikidataId')]
    wd_dyns = query_dynasties_sparql(dyn_qids)
    dyn_imgs = [v[k] for v in wd_dyns.values() for k in ('arms', 'seal', 'flag') if v.get(k)]
    dyn_media = commons_image_meta(dyn_imgs)

    dyn_wp_targets = {}
    for d in dynasties:
        info = wd_dyns.get(d.get('wikidataId') or '')
        dyn_wp_targets[d['id']] = (info.get('enwiki') if info else None) or d['name']
    dyn_wp = wp_batch_lookup(dyn_wp_targets)

    dyn_updated = 0
    for d in dynasties:
        did = d['id']
        info = wd_dyns.get(d.get('wikidataId') or '')
        wp = dyn_wp.get(did)
        if wp:
            if wp.get('description'): d['summary'] = wp['description']
            if wp.get('extract'): d['description'] = wp['extract']
            if wp.get('url'): d['wikipediaUrl'] = wp['url']
        elif info and info.get('desc'):
            d['summary'] = info['desc']
        if info:
            if info['founders']: d['founders'] = info['founders'][:3]
            if info['countries']: d['originCountries'] = info['countries'][:4]
            em = info.get('arms') or info.get('seal') or info.get('flag')
            if em and em in dyn_media:
                d['emblemUrl'] = dyn_media[em]['thumbUrl']
                d['emblemLicense'] = dyn_media[em]['license']
        if d.get('description') or d.get('summary'):
            dyn_updated += 1
    save_json('public/data/rulers/dynasties-index.json', dynasties)
    print(f'Dynasties enriched: {dyn_updated} / {len(dynasties)}', flush=True)

    print('\n=== STEP 3: ENRICHED WARS (1,486) ===', flush=True)
    wars = load_json('public/data/wars/enriched-wars.json')
    w_qids = [w.get('qid') for w in wars if w.get('qid') and (len((w.get('description') or '').strip()) < 15 or not w.get('participants'))]
    wd_wars = query_wars_sparql(w_qids)

    war_wp_targets = {}
    for w in wars:
        if len((w.get('description') or '').strip()) < 15:
            info = wd_wars.get(w.get('qid') or '')
            war_wp_targets[w['id']] = (info.get('enwiki') if info else None) or w.get('wikipediaUrl') or w['name']
    print(f'Batch-fetching {len(war_wp_targets)} Wikipedia extracts for incomplete wars...', flush=True)
    war_wp = wp_batch_lookup(war_wp_targets)

    wars_updated = 0
    for w in wars:
        wid = w['id']
        changed = False
        info = wd_wars.get(w.get('qid') or '')
        wp = war_wp.get(wid)
        if wp and wp.get('extract'):
            w['description'] = wp['extract']
            if wp.get('url') and not w.get('wikipediaUrl'): w['wikipediaUrl'] = wp['url']
            if not w.get('qid') and wp.get('qid'): w['qid'] = wp['qid']
            changed = True
        elif info and info.get('desc') and len((w.get('description') or '').strip()) < 15:
            w['description'] = info['desc']; changed = True
        if info and not w.get('participants') and info['parts']:
            w['participants'] = info['parts'][:12]; changed = True
        if changed:
            wars_updated += 1
    save_json('public/data/wars/enriched-wars.json', wars)
    print(f'Wars enriched: {wars_updated} / {len(wars)}', flush=True)

if __name__ == '__main__':
    main()
