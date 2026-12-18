import json, os, re, socket, threading, time, glob, urllib.parse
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
    path = os.path.join(ROOT, *rel.split('/'))
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    for attempt in range(8):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            time.sleep(0.25 * (attempt + 1))
    # Fallback direct write if Windows file watcher holds rename lock
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    try:
        os.remove(tmp)
    except OSError:
        pass

def sparql_post(query, label='sparql'):
    s = get_session()
    for attempt in range(4):
        try:
            r = s.post(
                'https://query.wikidata.org/sparql',
                data={'query': query, 'format': 'json'},
                headers={'Accept': 'application/sparql-results+json'},
                timeout=(10, 45),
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

def commons_name_from_url(u):
    if not u:
        return None
    if 'Special:FilePath/' in u:
        return urllib.parse.unquote(u.split('Special:FilePath/', 1)[1])
    if '/wiki/File:' in u:
        return urllib.parse.unquote(u.split('/wiki/File:', 1)[1])
    return None

def parse_year(s):
    if not s:
        return None
    m = re.match(r'^(-?\d{1,4})-', s)
    return int(m.group(1)) if m else None

def query_rulers_sparql(qids):
    qlist = sorted({q for q in qids if q and re.match(r'^Q\d+$', q)})
    chunks = [qlist[i:i+200] for i in range(0, len(qlist), 200)]
    out = {}
    def run_chunk(chunk):
        vals = ' '.join(f'wd:{q}' for q in chunk)
        q = f"""SELECT ?item ?desc ?enwiki
  (SAMPLE(?img) AS ?imgUrl)
  (SAMPLE(?dob) AS ?dobVal) (SAMPLE(?dod) AS ?dodVal)
  (SAMPLE(?bpL) AS ?birthPlace) (SAMPLE(?dpL) AS ?deathPlace)
WHERE {{
  VALUES ?item {{ {vals} }}
  OPTIONAL {{ ?item wdt:P18 ?img. }}
  OPTIONAL {{ ?item schema:description ?desc FILTER(LANG(?desc)="en") }}
  OPTIONAL {{ ?enwiki schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>. }}
  OPTIONAL {{ ?item wdt:P569 ?dob. }}
  OPTIONAL {{ ?item wdt:P570 ?dod. }}
  OPTIONAL {{ ?item wdt:P19 ?bp. ?bp rdfs:label ?bpL FILTER(LANG(?bpL)="en") }}
  OPTIONAL {{ ?item wdt:P20 ?dp. ?dp rdfs:label ?dpL FILTER(LANG(?dpL)="en") }}
}} GROUP BY ?item ?desc ?enwiki"""
        return sparql_post(q, 'rulers')

    done = 0
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(run_chunk, c) for c in chunks]
        for fut in as_completed(futs):
            for row in fut.result():
                qid = val_str(row, 'item').rsplit('/', 1)[-1]
                if not qid:
                    continue
                cur = out.setdefault(qid, {
                    'desc': '', 'enwiki': '', 'img': None,
                    'birthYear': None, 'deathYear': None,
                    'birthPlace': None, 'deathPlace': None,
                })
                if not cur['desc']: cur['desc'] = val_str(row, 'desc')
                if not cur['enwiki']: cur['enwiki'] = val_str(row, 'enwiki')
                if not cur['img']: cur['img'] = commons_name_from_url(val_str(row, 'imgUrl'))
                if cur['birthYear'] is None: cur['birthYear'] = parse_year(val_str(row, 'dobVal'))
                if cur['deathYear'] is None: cur['deathYear'] = parse_year(val_str(row, 'dodVal'))
                if not cur['birthPlace']: cur['birthPlace'] = val_str(row, 'birthPlace') or None
                if not cur['deathPlace']: cur['deathPlace'] = val_str(row, 'deathPlace') or None
            done += 1
            if done % 5 == 0 or done == len(chunks):
                print(f'  [rulers SPARQL] {done}/{len(chunks)} batches ({len(out)} QIDs)', flush=True)
    return out

def norm_wp_title(title_or_url):
    if not title_or_url:
        return None
    t = title_or_url.strip()
    if 'wikipedia.org/wiki/' in t:
        t = urllib.parse.unquote(t.split('wikipedia.org/wiki/', 1)[1])
    t = t.split('#')[0].replace('_', ' ').strip()
    return t or None

def wp_batch_lookup(id_to_title, exsentences=6):
    results = {}
    items = [(eid, norm_wp_title(t)) for eid, t in id_to_title.items() if norm_wp_title(t)]
    title_to_ids = {}
    for eid, t in items:
        title_to_ids.setdefault(t, []).append(eid)
    unique_titles = list(title_to_ids.keys())
    if not unique_titles:
        return results
    chunks = [unique_titles[i:i+20] for i in range(0, len(unique_titles), 20)]

    def pull(chunk):
        s = get_session()
        params = {
            'action': 'query',
            'prop': 'extracts|description|info|pageprops',
            'exintro': '1',
            'explaintext': '1',
            'exsentences': str(exsentences),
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

def wp_search_titles(items_list):
    """For items whose direct Wikipedia title didn't match, search Wikipedia by name safely."""
    found = {}
    def search_one(item):
        eid, query_name = item
        s = get_session()
        params = {'action': 'query', 'list': 'search', 'srsearch': query_name, 'srlimit': '1', 'format': 'json'}
        try:
            r = s.get('https://en.wikipedia.org/w/api.php', params=params, timeout=(6, 15))
            if r.status_code == 200:
                hits = r.json().get('query', {}).get('search', [])
                if hits:
                    hit_title = hits[0].get('title', '')
                    # Verify at least one significant word (>3 chars) overlaps
                    q_words = {w.lower() for w in re.findall(r'[a-zA-Z]{4,}', query_name)}
                    h_words = {w.lower() for w in re.findall(r'[a-zA-Z]{4,}', hit_title)}
                    if q_words & h_words:
                        return (eid, hit_title)
        except Exception:
            pass
        return (eid, None)

    with ThreadPoolExecutor(max_workers=6) as ex:
        for eid, title in ex.map(search_one, items_list):
            if title:
                found[eid] = title
    return found

def commons_image_meta(filenames, width=500):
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
            'iiurlwidth': str(width),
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
            if done % 10 == 0 or done == len(chunks):
                print(f'  [commons_meta] {done}/{len(chunks)} batches ({len(out)} media)', flush=True)
    return out

def main():
    print('=== STEP A: RULERS BIOGRAPHIES, REIGN SYNC & PORTRAITS (12,238) ===', flush=True)
    ridx = load_json('public/data/rulers/rulers-index.json')
    shard_paths = sorted(glob.glob(os.path.join(ROOT, 'public/data/rulers/dossiers/shard_*.json')))
    shards_by_name = {}
    dossier_to_shard = {}
    for sp in shard_paths:
        fn = os.path.basename(sp)
        with open(sp, encoding='utf-8') as f:
            data = json.load(f)
        shards_by_name[fn] = data
        for rid in data:
            dossier_to_shard[rid] = fn

    # Determine which rulers need Wikidata P18 / DOB / WP extract
    wd_qids_needed = set()
    wp_needed = {}
    for r in ridx:
        rid = r['id']
        sfn = dossier_to_shard.get(rid)
        d = shards_by_name[sfn].get(rid, {}) if sfn else {}
        is_prophetic = (
            rid == 'prophet_muhammad'
            or r.get('rulerCategory') == 'prophet_community_leader'
            or r.get('portraitType') == 'sacred_calligraphy'
        )
        bsum = ((d.get('biography') or {}).get('summary') or '').strip() if isinstance(d.get('biography'), dict) else ''
        need_portrait = (not is_prophetic) and (not r.get('portraitUrl')) and bool(r.get('wikidataId'))
        need_bio = len(bsum) < 90
        need_dates = (r.get('birthYear') is None or r.get('deathYear') is None) and bool(r.get('wikidataId'))
        if (need_portrait or need_bio or need_dates) and r.get('wikidataId'):
            wd_qids_needed.add(r['wikidataId'])

    print(f'Querying Wikidata SPARQL for {len(wd_qids_needed)} rulers needing bio/portrait/dates...', flush=True)
    wd_rulers = query_rulers_sparql(wd_qids_needed)

    img_files = [v['img'] for v in wd_rulers.values() if v.get('img')]
    print(f'Resolving Wikimedia Commons metadata for {len(img_files)} ruler portraits...', flush=True)
    ruler_media = commons_image_meta(img_files, width=500)

    for r in ridx:
        rid = r['id']
        sfn = dossier_to_shard.get(rid)
        d = shards_by_name[sfn].get(rid, {}) if sfn else {}
        bsum = ((d.get('biography') or {}).get('summary') or '').strip() if isinstance(d.get('biography'), dict) else ''
        if len(bsum) < 90:
            qinfo = wd_rulers.get(r.get('wikidataId') or '')
            wp_needed[rid] = (qinfo.get('enwiki') if qinfo else None) or d.get('wikipediaUrl') or r['name']

    print(f'Batch-fetching Wikipedia extracts for {len(wp_needed)} rulers with brief/missing bio...', flush=True)
    wp_rulers = wp_batch_lookup(wp_needed, exsentences=6)

    dirty_shards = set()
    portraits_added = 0
    bios_enriched = 0
    reigns_synced = 0

    for r in ridx:
        rid = r['id']
        sfn = dossier_to_shard.get(rid)
        d = shards_by_name[sfn].get(rid) if sfn else None
        is_prophetic = (
            rid == 'prophet_muhammad'
            or r.get('rulerCategory') == 'prophet_community_leader'
            or r.get('portraitType') == 'sacred_calligraphy'
        )
        qinfo = wd_rulers.get(r.get('wikidataId') or '')
        wp = wp_rulers.get(rid)

        # 1. Sync top-level reignStart/reignEnd from d['reigns'] if null
        if r.get('reignStart') is None and d and d.get('reigns'):
            valid_reigns = [rg for rg in d['reigns'] if rg.get('startYear') is not None or rg.get('endYear') is not None]
            if valid_reigns:
                r0 = valid_reigns[0]
                r['reignStart'] = r0.get('startYear')
                r['reignEnd'] = r0.get('endYear')
                if r.get('reignStart') is not None:
                    d['reignStart'] = r['reignStart']
                    d['reignEnd'] = r['reignEnd']
                    dirty_shards.add(sfn)
                    reigns_synced += 1

        # 2. Enrich birth/death year & places from Wikidata
        if qinfo:
            if r.get('birthYear') is None and qinfo['birthYear'] is not None:
                r['birthYear'] = qinfo['birthYear']
                if d is not None:
                    d['birthYear'] = qinfo['birthYear']; dirty_shards.add(sfn)
            if r.get('deathYear') is None and qinfo['deathYear'] is not None:
                r['deathYear'] = qinfo['deathYear']
                if d is not None:
                    d['deathYear'] = qinfo['deathYear']; dirty_shards.add(sfn)
            if d is not None:
                if not d.get('birthPlace') and qinfo['birthPlace']:
                    d['birthPlace'] = qinfo['birthPlace']; dirty_shards.add(sfn)
                if not d.get('deathPlace') and qinfo['deathPlace']:
                    d['deathPlace'] = qinfo['deathPlace']; dirty_shards.add(sfn)

            # 3. Portraits (never overwrite prophetic aniconic rules!)
            if (not is_prophetic) and (not r.get('portraitUrl')) and qinfo.get('img') and qinfo['img'] in ruler_media:
                fn = qinfo['img']
                m = ruler_media[fn]
                r['portraitUrl'] = m['thumbUrl']
                r['portraitType'] = 'contemporary_portrait' if (r.get('reignStart') or 0) >= 1840 else 'later_depiction'
                r['portraitVerification'] = 'verified_commons'
                if d is not None:
                    d['portraitUrl'] = m['thumbUrl']
                    d['portraitType'] = r['portraitType']
                    d['portraitVerification'] = 'verified_commons'
                    d['portrait'] = {
                        'url': m['thumbUrl'],
                        'sourceUrl': f'https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(fn)}',
                        'creator': None,
                        'license': m['license'],
                        'attribution': m['artist'],
                        'dateOriginal': None,
                        'type': r['portraitType'],
                        'verification': 'verified_commons',
                    }
                    dirty_shards.add(sfn)
                portraits_added += 1

        # 4. Biography enrichment
        if wp and wp.get('extract'):
            ext = wp['extract']
            if d is not None:
                bio_obj = d.get('biography')
                if not isinstance(bio_obj, dict):
                    bio_obj = {}
                old_sum = (bio_obj.get('summary') or '').strip()
                if len(ext) > len(old_sum):
                    bio_obj['summary'] = ext
                    d['biography'] = bio_obj
                    d['hasFullBiography'] = True
                    if wp.get('url') and not d.get('wikipediaUrl'):
                        d['wikipediaUrl'] = wp['url']
                    dirty_shards.add(sfn)
                    bios_enriched += 1
            if len((r.get('shortSummary') or '').strip()) < 40 or wp['extract'].startswith(r.get('shortSummary', '')[:20]):
                r['shortSummary'] = (ext[:175].rsplit(' ', 1)[0] + '…') if len(ext) > 175 else ext
            r['hasFullBiography'] = True
        elif d is not None:
            bio_obj = d.get('biography') or {}
            bsum = (bio_obj.get('summary') or '').strip() if isinstance(bio_obj, dict) else ''
            if len(bsum) >= 25 or len((r.get('shortSummary') or '').strip()) >= 25:
                r['hasFullBiography'] = True
                if not d.get('hasFullBiography'):
                    d['hasFullBiography'] = True
                    dirty_shards.add(sfn)

        if len((r.get('shortSummary') or '').strip()) < 10 and qinfo and qinfo.get('desc'):
            r['shortSummary'] = qinfo['desc']

    save_json('public/data/rulers/rulers-index.json', ridx)
    for fn in dirty_shards:
        save_json(f'public/data/rulers/dossiers/{fn}', shards_by_name[fn])
    print(f'Rulers enriched -> portraits added: {portraits_added}, bios enriched: {bios_enriched}, reign dates synced: {reigns_synced}, shards saved: {len(dirty_shards)}', flush=True)

    print('\n=== STEP B: REMAINING POLITIES, DYNASTIES & WARS SEARCH FALLBACK ===', flush=True)
    # Wars still missing desc
    wars = load_json('public/data/wars/enriched-wars.json')
    miss_w = [(w['id'], w['name']) for w in wars if len((w.get('description') or '').strip()) < 15]
    if miss_w:
        w_hits = wp_search_titles(miss_w)
        w_wps = wp_batch_lookup(w_hits, exsentences=5)
        w_fix = 0
        for w in wars:
            res = w_wps.get(w['id'])
            if res and res.get('extract'):
                w['description'] = res['extract']
                if res.get('url') and not w.get('wikipediaUrl'):
                    w['wikipediaUrl'] = res['url']
                w_fix += 1
        save_json('public/data/wars/enriched-wars.json', wars)
        print(f'Wars search fallback enriched: {w_fix} / {len(miss_w)}', flush=True)

    # Dynasties still missing desc
    dyns = load_json('public/data/rulers/dynasties-index.json')
    miss_d = [(d['id'], d['name']) for d in dyns if not (d.get('description') or '').strip()]
    if miss_d:
        d_hits = wp_search_titles([(did, f'{nm} dynasty') for did, nm in miss_d])
        d_wps = wp_batch_lookup(d_hits, exsentences=5)
        d_fix = 0
        for d in dyns:
            res = d_wps.get(d['id'])
            if res and res.get('extract'):
                d['description'] = res['extract']
                if not d.get('summary') and res.get('description'):
                    d['summary'] = res['description']
                if res.get('url') and not d.get('wikipediaUrl'):
                    d['wikipediaUrl'] = res['url']
                d_fix += 1
        save_json('public/data/rulers/dynasties-index.json', dyns)
        print(f'Dynasties search fallback enriched: {d_fix} / {len(miss_d)}', flush=True)

    print('\n=== STEP C: INCOMPLETE BATTLES NARRATIVE ENRICHMENT ===', flush=True)
    b_paths = sorted(glob.glob(os.path.join(ROOT, 'public/data/battles/dossiers/shard_*.json')))
    b_shards = {}
    b_targets = {}
    for sp in b_paths:
        fn = os.path.basename(sp)
        with open(sp, encoding='utf-8') as f:
            sd = json.load(f)
        b_shards[fn] = sd
        for bid, bd in sd.items():
            narr = bd.get('narratives') or {}
            has_t = any(bool(str(v).strip()) for v in narr.values()) if isinstance(narr, dict) else False
            if not has_t:
                srcs = bd.get('sources') or []
                wp_u = next((s.get('url') for s in srcs if s.get('url') and 'wikipedia.org/wiki/' in s['url']), None)
                b_targets[bid] = (fn, wp_u or bd.get('name'))

    print(f'Fetching Wikipedia summaries for {len(b_targets)} incomplete battles...', flush=True)
    b_wp = wp_batch_lookup({bid: t[1] for bid, t in b_targets.items()}, exsentences=5)
    still_miss_b = [(bid, b_shards[fn][bid].get('name', '')) for bid, (fn, _) in b_targets.items() if bid not in b_wp and b_shards[fn][bid].get('name')]
    if still_miss_b:
        hits = wp_search_titles(still_miss_b)
        b_wp.update(wp_batch_lookup(hits, exsentences=5))

    b_fixed = 0
    dirty_b = set()
    for bid, (fn, _) in b_targets.items():
        res = b_wp.get(bid)
        if res and res.get('extract'):
            bd = b_shards[fn][bid]
            narr = bd.get('narratives')
            if not isinstance(narr, dict):
                narr = {}
            narr['background'] = res['extract']
            bd['narratives'] = narr
            srcs = bd.get('sources') or []
            if res.get('url') and not any(s.get('url') == res['url'] for s in srcs):
                srcs.append({
                    'title': f"{bd.get('name', 'Battle')} — Wikipedia Historical Article",
                    'authorOrInstitution': 'Wikipedia Contributors (Wikimedia Foundation)',
                    'url': res['url'],
                    'license': 'CC BY-SA 4.0',
                    'sourceLevel': 'secondary',
                })
                bd['sources'] = srcs
            dirty_b.add(fn)
            b_fixed += 1
    for fn in dirty_b:
        save_json(f'public/data/battles/dossiers/{fn}', b_shards[fn])
    print(f'Battles narratives enriched: {b_fixed} / {len(b_targets)}', flush=True)

if __name__ == '__main__':
    main()
